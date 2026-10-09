import { Types } from 'mongoose';
import { env } from '../config/env';
import { Session, Unavailability, User, SessionStatus } from '../models';
import { badRequest, conflict, notFound } from '../utils/AppError';
import { toMinutes } from '../utils/helpers';

export const durationMs = () => env.sessionDurationMin * 60 * 1000;
export const endOf = (start: Date) => new Date(start.getTime() + durationMs());

/** Estados que "ocupan" la agenda */
const BUSY: SessionStatus[] = ['pending', 'scheduled'];

type Id = string | Types.ObjectId;

/** ¿El usuario (como mentor o alumno) tiene una sesión que se superpone con [start, end)? */
export async function hasSessionOverlap(userId: Id, start: Date, end: Date, excludeId?: Id) {
  return Session.exists({
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    status: { $in: BUSY },
    $or: [{ mentor: userId }, { student: userId }],
    date: { $lt: end },
    endDate: { $gt: start },
  });
}

export async function hasUnavailabilityOverlap(mentorId: Id, start: Date, end: Date) {
  return Unavailability.exists({ mentor: mentorId, from: { $lt: end }, to: { $gt: start } });
}

/** ¿El horario [start, end) cae dentro de alguna franja laboral del mentor? */
export function insideSchedule(schedule: { day: number; from: string; to: string }[], start: Date, end: Date) {
  // Las sesiones no cruzan la medianoche
  if (start.getDay() !== new Date(end.getTime() - 1).getDay()) return false;
  const s = start.getHours() * 60 + start.getMinutes();
  const e = s + Math.round((end.getTime() - start.getTime()) / 60000);
  return schedule.some((f) => f.day === start.getDay() && toMinutes(f.from) <= s && e <= toMinutes(f.to));
}

interface CheckOptions {
  mentorId: Id;
  studentId: Id;
  start: Date;
  excludeSessionId?: Id;
  /** Las solicitudes de alumnos deben respetar el horario laboral y la disponibilidad del mentor */
  enforceSchedule?: boolean;
}

/** Valida que un turno pueda reservarse. Lanza un error con el motivo si no. */
export async function assertSlotFree(opts: CheckOptions) {
  const { mentorId, studentId, start, excludeSessionId, enforceSchedule = true } = opts;
  const end = endOf(start);
  if (start.getTime() <= Date.now()) throw badRequest('La fecha y hora debe ser futura');

  if (enforceSchedule) {
    const mentor = await User.findById(mentorId).lean();
    if (!mentor || mentor.role !== 'mentor') throw notFound('Mentor no encontrado');
    if (mentor.available === false) throw conflict('El mentor no está disponible actualmente');
    if (!insideSchedule(mentor.schedule ?? [], start, end))
      throw conflict('El horario elegido está fuera del horario laboral del mentor');
  }
  if (await hasUnavailabilityOverlap(mentorId, start, end))
    throw conflict('El mentor está fuera de servicio en ese horario');
  if (await hasSessionOverlap(mentorId, start, end, excludeSessionId))
    throw conflict('El mentor ya tiene algo programado en ese horario');
  if (await hasSessionOverlap(studentId, start, end, excludeSessionId))
    throw conflict('El alumno ya tiene algo programado en ese horario');
}

/**
 * Devuelve los horarios de inicio libres para un día (YYYY-MM-DD) según la franja
 * laboral del mentor, descontando sesiones y períodos fuera de servicio del mentor y del alumno.
 */
export async function freeSlots(mentorId: Id, studentId: Id, day: string, enforceSchedule = true) {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) throw badRequest('Día inválido (formato YYYY-MM-DD)');
  const dayStart = new Date(y, m - 1, d, 0, 0);
  const dayEnd = new Date(y, m - 1, d + 1, 0, 0);

  const mentor = await User.findById(mentorId).lean();
  if (!mentor) throw notFound('Mentor no encontrado');
  if (enforceSchedule && mentor.available === false) return [];

  const ranges = enforceSchedule
    ? (mentor.schedule ?? []).filter((f) => f.day === dayStart.getDay())
    : [{ day: dayStart.getDay(), from: '00:00', to: '24:00' }];

  const [sessions, offs] = await Promise.all([
    Session.find({
      status: { $in: BUSY },
      $or: [{ mentor: mentorId }, { student: mentorId }, { mentor: studentId }, { student: studentId }],
      date: { $lt: dayEnd },
      endDate: { $gt: dayStart },
    }).lean(),
    Unavailability.find({ mentor: mentorId, from: { $lt: dayEnd }, to: { $gt: dayStart } }).lean(),
  ]);
  const busy = [...sessions.map((s) => [s.date, s.endDate]), ...offs.map((o) => [o.from, o.to])];

  const step = env.sessionDurationMin;
  const result: string[] = [];
  for (const r of ranges) {
    for (let min = toMinutes(r.from); min + step <= toMinutes(r.to); min += step) {
      const start = new Date(y, m - 1, d, Math.floor(min / 60), min % 60);
      const end = endOf(start);
      if (start.getTime() <= Date.now()) continue;
      if (busy.some(([a, b]) => a < end && b > start)) continue;
      result.push(start.toISOString());
    }
  }
  return [...new Set(result)].sort();
}
