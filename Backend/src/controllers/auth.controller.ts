import { Request, Response } from 'express';
import { User, UserDoc } from '../models';
import { signToken } from '../middlewares/auth';
import { badRequest, conflict, unauthorized, notFound } from '../utils/AppError';
import { baseFields, mentorFields, validatePassword } from '../services/userInput';
import { logger } from '../utils/logger';

function authResponse(user: UserDoc) {
  return { token: signToken({ id: String(user._id), role: user.role }), user: user.toJSON() };
}

/** Registro público: solo mentores y alumnos. Los admins se crean desde el panel. */
export async function register(req: Request, res: Response) {
  const { role } = req.body;
  if (role !== 'mentor' && role !== 'student') throw badRequest('Tipo de usuario inválido');

  const data = {
    ...baseFields(req.body),
    ...(role === 'mentor' ? mentorFields(req.body) : {}),
    password: validatePassword(req.body.password, req.body.confirmPassword),
    role,
  };
  if (await User.exists({ email: data.email })) throw conflict('Ya existe una cuenta con ese email');

  const user = (await User.create(data)) as unknown as UserDoc;
  logger.info(`Nuevo usuario registrado: ${user.email} (${role})`);
  res.status(201).json(authResponse(user));
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body ?? {};
  if (!email || !password) throw badRequest('Ingresá usuario y contraseña');
  const user = (await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password')) as UserDoc | null;
  if (!user || !(await user.comparePassword(String(password)))) {
    logger.warn(`Login fallido para ${email}`);
    throw unauthorized('Usuario o contraseña incorrectos');
  }
  res.json(authResponse(user));
}

export async function me(req: Request, res: Response) {
  const user = await User.findById(req.user!.id).select(req.user!.role === 'admin' ? '+credential' : '');
  if (!user) throw notFound('Usuario no encontrado');
  res.json(user);
}
