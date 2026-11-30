import { Schema, model, Types } from 'mongoose';

export const NOTIFICATION_TYPES = [
  'topic_accepted', // mentor: su pedido de tema fue aprobado
  'topic_rejected', // mentor: su pedido de tema fue rechazado
  'session_requested', // mentor: un alumno pidió una sesión
  'session_accepted', // alumno: el mentor aceptó la solicitud
  'session_rejected', // alumno: el mentor rechazó la solicitud
  'session_scheduled', // alumno: el mentor programó una sesión extra
  'session_finished', // alumno: la sesión terminó (ya puede calificar)
  'session_cancelled', // ambos: la sesión se canceló
  'admin_request', // admin: nueva denuncia o pedido de tema
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

const notificationSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, maxlength: 140 },
    message: { type: String, default: '', maxlength: 1000 },
    link: { type: String, default: '' }, // página a la que reubica al tocarla
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);

notificationSchema.index({ user: 1, read: 1, createdAt: -1 });

export const Notification = model('Notification', notificationSchema);
