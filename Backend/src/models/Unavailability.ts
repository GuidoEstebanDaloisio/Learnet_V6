import { Schema, model, Types } from 'mongoose';

// Periodo en que un mentor está fuera de servicio
const unavailabilitySchema = new Schema(
  {
    mentor: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    from: { type: Date, required: true },
    to: { type: Date, required: true },
    allDay: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const Unavailability = model('Unavailability', unavailabilitySchema);
