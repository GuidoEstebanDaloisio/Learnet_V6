import { badRequest } from '../utils/AppError';
import { isEmail, parseDate, toMinutes } from '../utils/helpers';

type Body = Record<string, unknown>;

export function parseSchedule(value: unknown) {
  let raw = value;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw); // llega como string cuando el form es multipart
    } catch {
      throw badRequest('Horario inválido');
    }
  }
  if (!Array.isArray(raw)) throw badRequest('Horario inválido');
  const schedule = raw.map((f) => ({ day: Number(f?.day), from: String(f?.from ?? ''), to: String(f?.to ?? '') }));
  for (const f of schedule) {
    if (!(f.day >= 0 && f.day <= 6) || !/^\d{2}:\d{2}$/.test(f.from) || !/^\d{2}:\d{2}$/.test(f.to))
      throw badRequest('Cada franja del horario debe tener día, hora desde y hora hasta');
    if (toMinutes(f.from) >= toMinutes(f.to)) throw badRequest('En el horario, "desde" debe ser anterior a "hasta"');
  }
  return schedule;
}

export function validateBirthDate(value: unknown) {
  const d = parseDate(value, 'Fecha de nacimiento');
  const age = (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
  if (age < 13 || age > 120) throw badRequest('La fecha de nacimiento no es válida (edad mínima 13 años)');
  return d;
}

/** Campos comunes a todos los roles (alta y edición) */
export interface BaseFields {
  firstName?: string;
  lastName?: string;
  email?: string;
  birthDate?: Date;
}

export function baseFields(body: Body, partial = false): BaseFields {
  const out: Record<string, string | Date> = {};
  for (const key of ['firstName', 'lastName'] as const) {
    if (body[key] !== undefined) {
      const v = String(body[key]).trim();
      if (!v) throw badRequest('Nombre y apellido son obligatorios');
      out[key] = v;
    } else if (!partial) throw badRequest('Nombre y apellido son obligatorios');
  }
  if (body.email !== undefined || !partial) {
    if (!isEmail(body.email)) throw badRequest('Email inválido');
    out.email = String(body.email).toLowerCase().trim();
  }
  if (body.birthDate !== undefined || !partial) out.birthDate = validateBirthDate(body.birthDate);
  return out;
}

export function mentorFields(body: Body, partial = false) {
  const out: Body = {};
  if (body.experience !== undefined || !partial) {
    if (!String(body.experience ?? '').trim()) throw badRequest('La experiencia es obligatoria');
    out.experience = String(body.experience).trim();
  }
  if (body.about !== undefined || !partial) {
    if (!String(body.about ?? '').trim()) throw badRequest('"Sobre mí" es obligatorio');
    out.about = String(body.about).trim();
  }
  if (body.price !== undefined || !partial) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0) throw badRequest('El precio debe ser un número mayor o igual a 0');
    out.price = price;
  }
  if (body.schedule !== undefined || !partial) {
    const schedule = parseSchedule(body.schedule);
    if (!schedule.length) throw badRequest('Indicá al menos una franja de horario laboral');
    out.schedule = schedule;
  }
  if (body.available !== undefined) out.available = body.available === true || body.available === 'true';
  return out;
}

export function validatePassword(password: unknown, confirm: unknown) {
  if (typeof password !== 'string' || password.length < 6)
    throw badRequest('La contraseña debe tener al menos 6 caracteres');
  if (confirm !== undefined && password !== confirm) throw badRequest('Las contraseñas no coinciden');
  return password;
}
