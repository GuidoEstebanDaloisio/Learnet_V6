import { Schema, model, Types } from 'mongoose';

/** Período en el que un mentor está fuera de servicio. */
const unavailabilitySchema = new Schema(
  {
    mentor: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    from: { type: Date, required: true },
    to: { type: Date, required: true },
    allDay: { type: Boolean, default: false }, // marcado como "día completo"
  },
  { timestamps: true },
);

export const Unavailability = model('Unavailability', unavailabilitySchema);
