import { Request, Response } from 'express';
import { Mentorship, Topic, Session } from '../models';
import { badRequest, conflict, forbidden, notFound } from '../utils/AppError';
import { assertObjectId, searchRegex, sortDir } from '../utils/helpers';
import { notify, when } from '../services/notifications';

async function parseInput(body: Record<string, unknown>) {
  const title = String(body.title ?? '').trim();
  const description = String(body.description ?? '').trim();
  const topics = Array.isArray(body.topics) ? body.topics.map(String) : [];
  if (!title) throw badRequest('El título es obligatorio');
  if (!description) throw badRequest('La descripción es obligatoria');
  if (!topics.length) throw badRequest('Elegí al menos un tema');
  topics.forEach((t) => assertObjectId(t, 'Tema'));
  // Los temas deben existir en la base de datos
  const count = await Topic.countDocuments({ _id: { $in: topics } });
  if (count !== new Set(topics).size) throw badRequest('Alguno de los temas no existe. Podés solicitar uno nuevo.');
  return { title, description, topics };
}




// Mis mentorías
export async function myMentorships(req: Request, res: Response) {
  const rx = searchRegex(req.query.search);
  const filter: Record<string, unknown> = { mentor: req.user!.id, deleted: false };
  if (rx) {
    const topicIds = await Topic.find({ name: rx }).distinct('_id');
    filter.$or = [{ title: rx }, { description: rx }, { topics: { $in: topicIds } }];
  }
  const items = await Mentorship.find(filter)
    .populate('topics', 'name')
    .sort({ createdAt: sortDir(req.query.sort) })
    .lean();
  res.json(items);
}


export async function createMentorship(req: Request, res: Response) {
  const data = await parseInput(req.body ?? {});
  const m = await Mentorship.create({ ...data, mentor: req.user!.id });
  res.status(201).json(await m.populate('topics', 'name'));
}

// Verificación
async function ownMentorship(req: Request) {
  const m = await Mentorship.findOne({ _id: assertObjectId(req.params.id), deleted: false });
  if (!m) throw notFound('Mentoría no encontrada');
  if (String(m.mentor) !== req.user!.id) throw forbidden('Esta mentoría no es tuya');
  return m;
}


export async function updateMentorship(req: Request, res: Response) {
  const m = await ownMentorship(req);
  m.set(await parseInput(req.body ?? {}));
  await m.save();
  res.json(await m.populate('topics', 'name'));
}


export async function deleteMentorship(req: Request, res: Response) {
  const m = await ownMentorship(req);
  const active = await Session.exists({ mentorship: m._id, status: 'scheduled', date: { $gte: new Date() } });
  if (active) throw conflict('No podés eliminar una mentoría con sesiones programadas. Finalizalas primero.');
  // Las solicitudes pendientes se rechazan automáticamente
  const pending = await Session.find({ mentorship: m._id, status: 'pending' }).lean();
  await Session.updateMany({ mentorship: m._id, status: 'pending' }, { status: 'rejected', rejectionReason: 'La mentoría fue eliminada.' });
  for (const p of pending)
    await notify(p.student, {
      type: 'session_rejected',
      title: `Tu solicitud para "${m.title}" fue rechazada`,
      message: `El mentor eliminó la mentoría, así que no se puede dar la sesión del ${when(p.date)}.`,
      link: '/explorar',
    });
  m.deleted = true;
  await m.save();
  res.json({ message: 'Mentoría eliminada' });
}
