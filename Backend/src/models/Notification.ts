import { Schema, model, Types } from 'mongoose';

/** Tipos de aviso que puede recibir un usuario */
export const NOTIFICATION_TYPES = [
  'topic_accepted', // mentor: su pedido de tema fue aprobado
  'topic_rejected', // mentor: su pedido de tema fue rechazado (con motivo)
  'session_requested', // mentor: un alumno pidió una sesión
  'session_accepted', // alumno: el mentor aceptó la solicitud
  'session_rejected', // alumno: el mentor rechazó la solicitud (motivo opcional)
  'session_scheduled', // alumno: el mentor programó una sesión extra
  'session_finished', // alumno: la sesión terminó y ya puede calificarla
  'session_cancelled', // ambos: la sesión se canceló (por ejemplo, se eliminó la cuenta de la otra persona)
  'admin_request', // admin: llegó una denuncia o un pedido de tema nuevo
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

const notificationSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, maxlength: 140 },
    message: { type: String, default: '', maxlength: 1000 },
    link: { type: String, default: '' }, // ruta del frontend a la que lleva al tocarla
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);

notificationSchema.index({ user: 1, read: 1, createdAt: -1 });

export const Notification = model('Notification', notificationSchema);
