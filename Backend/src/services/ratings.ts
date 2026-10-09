import { Types } from 'mongoose';
import { Review, User } from '../models';

/** Recalcula el promedio de valoraciones del mentor (se guarda para poder ordenar rápido). */
export async function refreshMentorRating(mentorId: string | Types.ObjectId) {
  const reviews = await Review.find({ mentor: mentorId }).select('rating').lean();
  const count = reviews.length;
  const avg = count ? reviews.reduce((acc, r) => acc + r.rating, 0) / count : 0;
  await User.updateOne({ _id: mentorId }, { ratingAvg: Math.round(avg * 10) / 10, ratingCount: count });
}
