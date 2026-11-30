import { Types } from 'mongoose';
import { Notification, NotificationType, User } from '../models';
import { push } from './realtime';
import { logger } from '../utils/logger';
import { formatDate } from '../utils/helpers';

type Id = string | Types.ObjectId | { _id: Types.ObjectId | string };

// Aceptar un id o un documento ya populado
const toId = (u: Id) => String(typeof u === 'object' && u !== null && '_id' in u ? u._id : u);

interface NewNotification {
  type: NotificationType;
  title: string;
  message?: string;
  link?: string;
}

// Crear notificación para uno o varios usuarios (si falla, se loguea para no detener la accion principal)
export async function notify(users: Id | Id[], data: NewNotification) {
  const list = [...new Set((Array.isArray(users) ? users : [users]).filter(Boolean).map(toId))];
  if (!list.length) return;
  try {
    const created = await Notification.insertMany(list.map((user) => ({ user, ...data })));
    // Avisar al instante a quien tenga la página abierta
    for (const n of created) push(toId(n.user as Id), 'notification', n.toJSON());
  } catch (err) {
    logger.error(`No se pudo crear la notificación ${data.type}: ${(err as Error).message}`, { stack: (err as Error).stack });
  }
}

// Formato para la fecha y nombre en los textos
export const when = (d: Date) => formatDate(d);
export const nameOf = (u?: { firstName?: string; lastName?: string } | null) =>
  u ? `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() : 'Un usuario';

// Notificar a todos los admins
export async function notifyAdmins(data: NewNotification) {
  const admins = await User.find({ role: 'admin' }).distinct('_id');
  await notify(admins, data);
}
