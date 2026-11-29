import fs from 'fs/promises';
import path from 'path';
import { Request, Response } from 'express';
import { User, Mentorship, Review, Session, Unavailability, ROLES, Role } from '../models';
import { badRequest, conflict, forbidden, notFound } from '../utils/AppError';
import { assertObjectId, searchRegex, sortDir } from '../utils/helpers';
import { baseFields, mentorFields, validatePassword } from '../services/userInput';
import { UPLOAD_DIR } from '../middlewares/upload';
import { logger } from '../utils/logger';
import { nameOf, notify, when } from '../services/notifications';

async function removeFile(relPath?: string | null) {
  if (!relPath) return;
  await fs.unlink(path.join(UPLOAD_DIR, path.basename(relPath))).catch(() => undefined);
}

/** Perfil de cualquier usuario (requiere estar logueado). */
export async function getProfile(req: Request, res: Response) {
  const id = assertObjectId(req.params.id);
  const isSelf = id === req.user!.id;
  const user = await User.findById(id).select(isSelf ? '+credential' : '').lean();
  if (!user) throw notFound('Usuario no encontrado');

  // La credencial solo la ve el propio administrador
  if (!(isSelf && user.role === 'admin')) delete (user as { credential?: string }).credential;
  delete (user as { password?: string }).password;

  if (user.role !== 'mentor') return res.json({ user });

  const [mentorships, reviews] = await Promise.all([
    Mentorship.find({ mentor: id, deleted: false }).populate('topics', 'name').sort({ createdAt: -1 }).lean(),
    Review.find({ mentor: id })
      .populate('student', 'firstName lastName avatar')
      .populate('mentorship', 'title')
      .sort({ createdAt: -1 })
      .lean(),
  ]);
  res.json({ user, mentorships, reviews });
}

/** Editar el propio perfil. Acepta multipart/form-data con el campo "avatar" (imagen). */
export async function updateMe(req: Request, res: Response) {
  const user = await User.findById(req.user!.id).select('+credential');
  if (!user) throw notFound();
  const body = req.body ?? {};

  const updates: Record<string, unknown> = { ...baseFields(body, true) };
  if (user.role === 'mentor') Object.assign(updates, mentorFields(body, true));
  if (user.role === 'admin' && body.credential !== undefined) {
    const credential = String(body.credential).trim();
    if (credential.length < 4) throw badRequest('La credencial debe tener al menos 4 caracteres');
    updates.credential = credential;
  }
  if (updates.email && updates.email !== user.email && (await User.exists({ email: updates.email })))
    throw conflict('Ese email ya está en uso');

  if (req.file) {
    await removeFile(user.avatar);
    updates.avatar = `/uploads/${req.file.filename}`;
  } else if (body.removeAvatar === 'true' || body.removeAvatar === true) {
    await removeFile(user.avatar);
    updates.avatar = null;
  }

  user.set(updates);
  await user.save();
  res.json(user.toJSON());
}

/** Listado de usuarios (admin) con búsqueda, filtro por roles y orden. */
export async function listUsers(req: Request, res: Response) {
  const { search, roles, sort } = req.query;
  const filter: Record<string, unknown> = {};
  const rolesList = String(roles ?? '')
    .split(',')
    .filter((r): r is Role => (ROLES as readonly string[]).includes(r));
  if (rolesList.length) filter.role = { $in: rolesList };
  const rx = searchRegex(search);
  if (rx) filter.$or = [{ firstName: rx }, { lastName: rx }, { email: rx }];

  const users = await User.find(filter)
    .select('firstName lastName email role birthDate createdAt avatar')
    .sort({ createdAt: sortDir(sort) })
    .lean();
  res.json(users);
}

/** Alta de un nuevo administrador (solo admins). */
export async function createAdmin(req: Request, res: Response) {
  const body = req.body ?? {};
  const credential = String(body.credential ?? '').trim();
  if (credential.length < 4) throw badRequest('La credencial debe tener al menos 4 caracteres');
  const data = {
    ...baseFields(body),
    password: validatePassword(body.password, body.confirmPassword),
    credential,
    role: 'admin' as const,
  };
  if (await User.exists({ email: data.email })) throw conflict('Ya existe una cuenta con ese email');
  const user = await User.create(data);
  logger.info(`Admin ${req.user!.id} creó al administrador ${user.email}`);
  res.status(201).json(user.toJSON());
}

/** Elimina un usuario y limpia sus datos asociados. */
export async function deleteUserCascade(id: string) {
  const user = await User.findById(id);
  if (!user) throw notFound('Usuario no encontrado');
  const now = new Date();
  const affected = await Session.find({
    $or: [{ mentor: id }, { student: id }],
    status: { $in: ['pending', 'scheduled'] },
    date: { $gte: now },
  }).populate<{ mentorship: { title: string } | null }>('mentorship', 'title');
  await Promise.all([
    Mentorship.updateMany({ mentor: id }, { deleted: true }),
    Session.updateMany(
      { $or: [{ mentor: id }, { student: id }], status: { $in: ['pending', 'scheduled'] }, date: { $gte: now } },
      { status: 'cancelled' },
    ),
    Unavailability.deleteMany({ mentor: id }),
  ]);
  for (const s of affected) {
    const other = String(s.mentor) === id ? s.student : s.mentor;
    await notify(other, {
      type: 'session_cancelled',
      title: `Se canceló la sesión de "${s.mentorship?.title ?? 'una mentoría'}"`,
      message: `La sesión del ${when(s.date)} se canceló porque la cuenta de ${nameOf(user)} ya no existe.`,
      link: '/agenda',
    });
  }
  await removeFile(user.avatar);
  await user.deleteOne();
  return user;
}

export async function deleteUser(req: Request, res: Response) {
  const id = assertObjectId(req.params.id);
  if (id === req.user!.id) throw badRequest('No podés eliminar tu propio usuario');
  const target = await User.findById(id).select('+credential').lean();
  if (!target) throw notFound('Usuario no encontrado');

  // Para eliminar a otro administrador hay que ingresar la credencial de ese administrador
  if (target.role === 'admin') {
    const credential = String(req.body?.credential ?? '');
    if (!credential) throw badRequest('Ingresá la credencial del administrador a eliminar');
    if (credential !== target.credential) throw forbidden('La credencial ingresada es incorrecta');
  }
  await deleteUserCascade(id);
  logger.info(`Admin ${req.user!.id} eliminó al usuario ${target.email}`);
  res.json({ message: 'Usuario eliminado' });
}
