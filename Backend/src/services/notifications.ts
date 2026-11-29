import { Types } from 'mongoose';
import { Notification, NotificationType } from '../models';
import { logger } from '../utils/logger';
import { formatDate } from '../utils/helpers';

type Id = string | Types.ObjectId;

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
  const list = (Array.isArray(users) ? users : [users]).filter(Boolean);
  if (!list.length) return;
  try {
    await Notification.insertMany(list.map((user) => ({ user, ...data })));
  } catch (err) {
    logger.error(`No se pudo crear la notificación ${data.type}: ${(err as Error).message}`, { stack: (err as Error).stack });
  }
}

export const when = (d: Date) => formatDate(d);
export const nameOf = (u?: { firstName?: string; lastName?: string } | null) =>
  u ? `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() : 'Un usuario';
