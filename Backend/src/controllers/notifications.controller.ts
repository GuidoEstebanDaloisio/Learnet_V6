import { Request, Response } from 'express';
import { Notification } from '../models';
import { notFound } from '../utils/AppError';
import { assertObjectId } from '../utils/helpers';

/** Últimas notificaciones del usuario logueado y cantidad sin leer */
export async function myNotifications(req: Request, res: Response) {
  const [items, unread] = await Promise.all([
    Notification.find({ user: req.user!.id }).sort({ createdAt: -1 }).limit(30).lean(),
    Notification.countDocuments({ user: req.user!.id, read: false }),
  ]);
  res.json({ items, unread });
}

export async function markRead(req: Request, res: Response) {
  const n = await Notification.findOneAndUpdate(
    { _id: assertObjectId(req.params.id), user: req.user!.id },
    { read: true },
    { new: true },
  );
  if (!n) throw notFound('Notificación no encontrada');
  res.json(n);
}

export async function markAllRead(req: Request, res: Response) {
  await Notification.updateMany({ user: req.user!.id, read: false }, { read: true });
  res.json({ message: 'Todas las notificaciones quedaron como leídas' });
}
