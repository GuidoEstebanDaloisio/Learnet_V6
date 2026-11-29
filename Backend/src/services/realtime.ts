import crypto from 'crypto';
import { Response } from 'express';
import { logger } from '../utils/logger';

/**
 * Envío de eventos en tiempo real con Server-Sent Events (SSE).
 * Cada pestaña abierta mantiene una conexión GET /api/notifications/stream y el servidor
 * le escribe un evento apenas se crea una notificación para ese usuario.
 */
const clients = new Map<string, Set<Response>>();

/**
 * EventSource (del navegador) no permite mandar el header Authorization, y poner el JWT
 * en la URL lo dejaría en los logs. Por eso se usa un "ticket": un código aleatorio de un
 * solo uso que vale 60 segundos y se pide con el JWT antes de abrir la conexión.
 */
const tickets = new Map<string, { userId: string; expires: number }>();
const TICKET_TTL_MS = 60_000;

export function createTicket(userId: string) {
  const now = Date.now();
  for (const [t, v] of tickets) if (v.expires < now) tickets.delete(t); // limpieza
  const ticket = crypto.randomBytes(24).toString('hex');
  tickets.set(ticket, { userId, expires: now + TICKET_TTL_MS });
  return ticket;
}

/** Devuelve el usuario del ticket y lo invalida (un solo uso) */
export function redeemTicket(ticket: string): string | null {
  const t = tickets.get(ticket);
  tickets.delete(ticket);
  return t && t.expires >= Date.now() ? t.userId : null;
}

export function addClient(userId: string, res: Response) {
  if (!clients.has(userId)) clients.set(userId, new Set());
  clients.get(userId)!.add(res);
  // Comentario cada 25 s para que ningún proxy corte la conexión por inactividad
  const ping = setInterval(() => res.write(': ping\n\n'), 25_000);
  res.on('close', () => {
    clearInterval(ping);
    const set = clients.get(userId);
    set?.delete(res);
    if (set && !set.size) clients.delete(userId);
  });
}

/** Envía un evento a todas las pestañas abiertas del usuario */
export function push(userId: string, event: string, data: unknown) {
  const set = clients.get(userId);
  if (!set) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of set) {
    try {
      res.write(payload);
    } catch (err) {
      logger.warn(`No se pudo enviar un evento en tiempo real: ${(err as Error).message}`);
    }
  }
}
