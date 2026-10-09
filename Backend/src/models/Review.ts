import { Schema, model, Types } from 'mongoose';

const reviewSchema = new Schema(
  {
    session: { type: Types.ObjectId, ref: 'Session', required: true, unique: true },
    mentorship: { type: Types.ObjectId, ref: 'Mentorship', required: true },
    mentor: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    student: { type: Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true },
);

export const Review = model('Review', reviewSchema);
