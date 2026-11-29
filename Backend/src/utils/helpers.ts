import { Types } from 'mongoose';
import { badRequest } from './AppError';

/** Escapa un texto para usarlo dentro de una RegExp (búsquedas). */
export const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const searchRegex = (q: unknown) =>
  typeof q === 'string' && q.trim() ? new RegExp(escapeRegex(q.trim()), 'i') : null;

export function assertObjectId(id: unknown, label = 'id'): string {
  if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) throw badRequest(`${label} inválido`);
  return id;
}

export function parseDate(value: unknown, label = 'fecha'): Date {
  const d = new Date(String(value));
  if (!value || Number.isNaN(d.getTime())) throw badRequest(`${label} inválida`);
  return d;
}

export function requireFields(body: Record<string, unknown>, fields: string[]) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '');
  if (missing.length) throw badRequest(`Faltan campos obligatorios: ${missing.join(', ')}`);
}

export const isEmail = (v: unknown) => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

/** Convierte "HH:mm" a minutos desde las 00:00 */
export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const sortDir = (sort: unknown, oldestKey = 'oldest') => (sort === oldestKey ? 1 : -1);

/** Fecha legible en la zona horaria de la app, ej: "12/10/2026 18:00" */
export const formatDate = (d: Date) =>
  new Intl.DateTimeFormat('es-AR', {
    timeZone: process.env.TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);

/** URL apta para el log: oculta el ticket de la conexión en tiempo real */
export const safeUrl = (url: string) => url.replace(/([?&]ticket=)[^&]+/, '$1***');
