import { Request, Response } from 'express';
import { Topic, Mentorship, topicKey } from '../models';
import { badRequest, conflict, notFound } from '../utils/AppError';
import { assertObjectId, searchRegex } from '../utils/helpers';

const SORTS: Record<string, Record<string, 1 | -1>> = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  az: { nameKey: 1 },
  za: { nameKey: -1 },
};

export async function listTopics(req: Request, res: Response) {
  const { search, sort } = req.query;
  const rx = searchRegex(search);
  const filter = rx ? { $or: [{ name: rx }, { description: rx }] } : {};
  const topics = await Topic.find(filter)
    .sort(SORTS[String(sort)] ?? SORTS.az)
    .lean();
  res.json(topics);
}

/** Crea un tema validando que no exista otro con el mismo nombre (ignora mayúsculas y acentos) */
export async function createTopicRecord(nameRaw: unknown, descriptionRaw: unknown) {
  const name = String(nameRaw ?? '').trim();
  if (!name) throw badRequest('El nombre del tema es obligatorio');
  const exists = await Topic.findOne({ nameKey: topicKey(name) });
  if (exists) throw conflict(`El tema "${exists.name}" ya existe`);
  return Topic.create({ name, description: String(descriptionRaw ?? '').trim() });
}

export async function createTopic(req: Request, res: Response) {
  const topic = await createTopicRecord(req.body?.name, req.body?.description);
  res.status(201).json(topic);
}

export async function updateTopic(req: Request, res: Response) {
  const id = assertObjectId(req.params.id);
  const topic = await Topic.findById(id);
  if (!topic) throw notFound('Tema no encontrado');
  const name = String(req.body?.name ?? topic.name).trim();
  if (!name) throw badRequest('El nombre del tema es obligatorio');
  const dup = await Topic.findOne({ _id: { $ne: id }, nameKey: topicKey(name) });
  if (dup) throw conflict(`El tema "${dup.name}" ya existe`);
  topic.name = name;
  if (req.body?.description !== undefined) topic.description = String(req.body.description).trim();
  await topic.save();
  res.json(topic);
}

export async function deleteTopic(req: Request, res: Response) {
  const id = assertObjectId(req.params.id);
  const topic = await Topic.findByIdAndDelete(id);
  if (!topic) throw notFound('Tema no encontrado');
  await Mentorship.updateMany({ topics: id }, { $pull: { topics: id } });
  res.json({ message: 'Tema eliminado' });
}
