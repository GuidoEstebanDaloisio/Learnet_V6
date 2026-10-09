import { Schema, model, Types } from 'mongoose';

const mentorshipSchema = new Schema(
  {
    mentor: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    topics: [{ type: Types.ObjectId, ref: 'Topic', required: true }],
    // Borrado lógico: las sesiones históricas siguen referenciando la mentoría
    deleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

export const Mentorship = model('Mentorship', mentorshipSchema);
