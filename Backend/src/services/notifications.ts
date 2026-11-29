import { Types } from 'mongoose';
import { Notification, NotificationType, User } from '../models';
import { push } from './realtime';
import { logger } from '../utils/logger';
import { formatDate } from '../utils/helpers';

type Id = string | Types.ObjectId | { _id: Types.ObjectId | string };

/** Acepta un id o un documento ya "populado" (ej: session.student después de populate) */
const toId = (u: Id) => String(typeof u === 'object' && u !== null && '_id' in u ? u._id : u);

interface NewNotification {
  type: NotificationType;
  title: string;
  message?: string;
  link?: string;
}

/**
 * Crea una notificación para uno o varios usuarios.
 * Si falla, solo se registra en el log: un aviso que no se pudo crear nunca debe
 * hacer fallar la acción principal (aceptar una sesión, crear un tema, etc.).
 */
export async function notify(users: Id | Id[], data: NewNotification) {
  const list = [...new Set((Array.isArray(users) ? users : [users]).filter(Boolean).map(toId))];
  if (!list.length) return;
  try {
    const created = await Notification.insertMany(list.map((user) => ({ user, ...data })));
    // Aviso inmediato a quienes tengan la página abierta
    for (const n of created) push(toId(n.user as Id), 'notification', n.toJSON());
  } catch (err) {
    logger.error(`No se pudo crear la notificación ${data.type}: ${(err as Error).message}`, { stack: (err as Error).stack });
  }
}

export const when = (d: Date) => formatDate(d);
export const nameOf = (u?: { firstName?: string; lastName?: string } | null) =>
  u ? `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() : 'Un usuario';

/** Notifica a todos los administradores */
export async function notifyAdmins(data: NewNotification) {
  const admins = await User.find({ role: 'admin' }).distinct('_id');
  await notify(admins, data);
}
