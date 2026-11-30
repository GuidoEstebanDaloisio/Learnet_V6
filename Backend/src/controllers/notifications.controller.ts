import { Request, Response } from 'express';
import { Notification } from '../models';
import { notFound, unauthorized } from '../utils/AppError';
import { addClient, createTicket, redeemTicket } from '../services/realtime';
import { assertObjectId } from '../utils/helpers';

// Ultimas notificaciones del usuario logueado y cantidad sin leer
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


// ACTUALIZACION A TIEMPO REAL
// Primero: con el JWT se pide un ticket de un solo uso para abrir la conexión en tiempo real
export function streamTicket(req: Request, res: Response) {
  res.json({ ticket: createTicket(req.user!.id) });
}

// Segundo: conexión abierta (Server-Sent Events) por la que llegan las notificaciones al instante
export function stream(req: Request, res: Response) {
  const userId = redeemTicket(String(req.query.ticket ?? ''));
  if (!userId) throw unauthorized('Ticket inválido o vencido');
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 5000\n\n'); // si se corta, el navegador reintenta a los 5 s
  res.write('event: ready\ndata: {}\n\n');
  addClient(userId, res);
}
