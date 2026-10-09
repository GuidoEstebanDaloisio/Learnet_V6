import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { User, Mentorship, Topic } from '../models';
import { searchRegex } from '../utils/helpers';

const SORTS: Record<string, Record<string, 1 | -1>> = {
  oldest: { createdAt: 1 },
  newest: { createdAt: -1 },
  rating: { ratingAvg: -1, ratingCount: -1 },
  priceDesc: { price: -1 },
  priceAsc: { price: 1 },
};

/**
 * Explorar mentores (público). Busca por nombre, experiencia, "sobre mí",
 * títulos de mentorías y temas (área de conocimiento).
 */
export async function exploreMentors(req: Request, res: Response) {
  const { search, topic, minPrice, maxPrice, sort } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(48, Math.max(1, Number(req.query.pageSize) || 12));

  const filter: Record<string, unknown> = { role: 'mentor' };
  const price: Record<string, number> = {};
  if (minPrice !== undefined && minPrice !== '') price.$gte = Number(minPrice);
  if (maxPrice !== undefined && maxPrice !== '') price.$lte = Number(maxPrice);
  if (Object.keys(price).length) filter.price = price;

  const and: Record<string, unknown>[] = [];
  const rx = searchRegex(search);
  if (rx) {
    const topicIds = await Topic.find({ name: rx }).distinct('_id');
    const mentorIds = await Mentorship.find({
      deleted: false,
      $or: [{ title: rx }, { topics: { $in: topicIds } }],
    }).distinct('mentor');
    and.push({
      $or: [{ firstName: rx }, { lastName: rx }, { experience: rx }, { about: rx }, { _id: { $in: mentorIds } }],
    });
  }
  if (typeof topic === 'string' && Types.ObjectId.isValid(topic)) {
    const mentorIds = await Mentorship.find({ deleted: false, topics: topic }).distinct('mentor');
    and.push({ _id: { $in: mentorIds } });
  }
  if (and.length) filter.$and = and;

  const [total, mentors] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .select('firstName lastName avatar experience about price ratingAvg ratingCount available createdAt')
      .sort({ ...(SORTS[String(sort)] ?? SORTS.rating), _id: 1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
  ]);

  // Temas que enseña cada mentor (para mostrar chips en la card)
  const ms = await Mentorship.find({ deleted: false, mentor: { $in: mentors.map((m) => m._id) } })
    .populate<{ topics: { _id: Types.ObjectId; name: string }[] }>('topics', 'name')
    .lean();
  const topicsByMentor = new Map<string, Map<string, string>>();
  for (const m of ms) {
    const key = String(m.mentor);
    if (!topicsByMentor.has(key)) topicsByMentor.set(key, new Map());
    for (const t of m.topics) topicsByMentor.get(key)!.set(String(t._id), t.name);
  }

  res.json({
    total,
    page,
    pageSize,
    items: mentors.map((m) => ({
      ...m,
      topics: [...(topicsByMentor.get(String(m._id))?.entries() ?? [])].map(([_id, name]) => ({ _id, name })),
    })),
  });
}

/** Precio mínimo y máximo entre los mentores (para el slider del filtro) */
export async function priceRange(_req: Request, res: Response) {
  const [min, max] = await Promise.all([
    User.findOne({ role: 'mentor' }).sort({ price: 1 }).select('price').lean(),
    User.findOne({ role: 'mentor' }).sort({ price: -1 }).select('price').lean(),
  ]);
  res.json({ min: min?.price ?? 0, max: max?.price ?? 0 });
}
