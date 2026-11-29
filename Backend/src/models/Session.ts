import { Schema, model, Types } from 'mongoose';

/**
 * Una sesión nace como solicitud (pending). El mentor la acepta (scheduled, con link)
 * o la rechaza (rejected). Al terminar, el mentor la finaliza (finished).
 */
export const SESSION_STATUS = ['pending', 'scheduled', 'rejected', 'finished', 'cancelled'] as const;
export type SessionStatus = (typeof SESSION_STATUS)[number];

const sessionSchema = new Schema(
  {
    mentorship: { type: Types.ObjectId, ref: 'Mentorship', required: true },
    mentor: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    student: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: Date, required: true }, // inicio
    endDate: { type: Date, required: true },
    status: { type: String, enum: SESSION_STATUS, default: 'pending', index: true },
    message: { type: String, trim: true, maxlength: 1000, default: '' }, // mensaje opcional del alumno
    meetingLink: { type: String, trim: true, default: '' },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: '' }, // motivo opcional del mentor
    reviewed: { type: Boolean, default: false },
  },
  { timestamps: true },
);

sessionSchema.index({ mentor: 1, date: 1, endDate: 1 });
sessionSchema.index({ student: 1, date: 1, endDate: 1 });

export const Session = model('Session', sessionSchema);
