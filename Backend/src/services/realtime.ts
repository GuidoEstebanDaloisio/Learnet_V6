import crypto from 'crypto';
import { Response } from 'express';
import { logger } from '../utils/logger';

// Notificaciones en tiempo real (Server-Sent Events): una conexión abierta por pestaña
const clients = new Map<string, Set<Response>>();

// Tickets de un solo uso (60 s) para abrir la conexión sin poner el JWT en la URL
const tickets = new Map<string, { userId: string; expires: number }>();
const TICKET_TTL_MS = 60_000;

export function createTicket(userId: string) {
  const now = Date.now();
  for (const [t, v] of tickets) if (v.expires < now) tickets.delete(t); // borrar los vencidos
  const ticket = crypto.randomBytes(24).toString('hex');
  tickets.set(ticket, { userId, expires: now + TICKET_TTL_MS });
  return ticket;
}

// Devolver el usuario del ticket y anularlo
export function redeemTicket(ticket: string): string | null {
  const t = tickets.get(ticket);
  tickets.delete(ticket);
  return t && t.expires >= Date.now() ? t.userId : null;
}

export function addClient(userId: string, res: Response) {
  if (!clients.has(userId)) clients.set(userId, new Set());
  clients.get(userId)!.add(res);
  // Mensaje cada 25 s para que la conexión no se corte por inactividad
  const ping = setInterval(() => res.write(': ping\n\n'), 25_000);
  res.on('close', () => {
    clearInterval(ping);
    const set = clients.get(userId);
    set?.delete(res);
    if (set && !set.size) clients.delete(userId);
  });
}

// Enviar un evento a todas las pestañas abiertas del usuario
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
