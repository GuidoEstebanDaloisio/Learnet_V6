import { Types } from 'mongoose';
import { badRequest } from './AppError';

// Escapar un texto para usarlo en una búsqueda (RegExp)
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

// Convertir "HH:mm" a minutos
export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const sortDir = (sort: unknown, oldestKey = 'oldest') => (sort === oldestKey ? 1 : -1);

// Fecha legible (ej: 12/10/2026 18:00)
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

// URL para el log, con el ticket oculto
export const safeUrl = (url: string) => url.replace(/([?&]ticket=)[^&]+/, '$1***');
