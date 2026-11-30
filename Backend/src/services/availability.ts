import { Types } from 'mongoose';
import { env } from '../config/env';
import { Session, Unavailability, User, SessionStatus } from '../models';
import { badRequest, conflict, notFound } from '../utils/AppError';
import { toMinutes } from '../utils/helpers';

export const durationMs = () => env.sessionDurationMin * 60 * 1000;
export const endOf = (start: Date) => new Date(start.getTime() + durationMs());

// Estados que ocupan la agenda
const BUSY: SessionStatus[] = ['pending', 'scheduled'];

type Id = string | Types.ObjectId;

// Verificar si el usuario tiene una sesión que se superpone con ese horario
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

// Verificar si el horario cae dentro del horario laboral del mentor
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
  // true para alumnos (respetar horario laboral y disponibilidad del mentor)
  enforceSchedule?: boolean;
}

// Validar que el turno se pueda reservar (si no, error con el motivo)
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

type Busy = [Date, Date][];
type MentorLike = { available?: boolean | null; schedule?: { day: number; from: string; to: string }[] | null };

// Turnos de un día (los libres y el total que todavía no pasó)
function slotsOfDay(mentor: MentorLike, busy: Busy, y: number, m: number, d: number, enforceSchedule: boolean) {
  const dayStart = new Date(y, m - 1, d, 0, 0);
  if (enforceSchedule && mentor.available === false) return { free: [] as string[], total: 0 };
  const ranges = enforceSchedule
    ? (mentor.schedule ?? []).filter((f) => f.day === dayStart.getDay())
    : [{ day: dayStart.getDay(), from: '00:00', to: '24:00' }];

  const step = env.sessionDurationMin;
  const free = new Set<string>();
  const all = new Set<string>();
  for (const r of ranges) {
    for (let min = toMinutes(r.from); min + step <= toMinutes(r.to); min += step) {
      const start = new Date(y, m - 1, d, Math.floor(min / 60), min % 60);
      if (start.getTime() <= Date.now()) continue;
      const end = endOf(start);
      all.add(start.toISOString());
      if (!busy.some(([a, b]) => a < end && b > start)) free.add(start.toISOString());
    }
  }
  return { free: [...free].sort(), total: all.size };
}

// Sesiones del mentor o del alumno y ausencias del mentor en ese período
async function busyBetween(mentorId: Id, studentId: Id, from: Date, to: Date): Promise<Busy> {
  const [sessions, offs] = await Promise.all([
    Session.find({
      status: { $in: BUSY },
      $or: [{ mentor: mentorId }, { student: mentorId }, { mentor: studentId }, { student: studentId }],
      date: { $lt: to },
      endDate: { $gt: from },
    }).lean(),
    Unavailability.find({ mentor: mentorId, from: { $lt: to }, to: { $gt: from } }).lean(),
  ]);
  return [...sessions.map((s) => [s.date, s.endDate] as [Date, Date]), ...offs.map((o) => [o.from, o.to] as [Date, Date])];
}

// Horarios libres de un día para el mentor y el alumno
export async function freeSlots(mentorId: Id, studentId: Id, day: string, enforceSchedule = true) {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) throw badRequest('Día inválido (formato YYYY-MM-DD)');
  const mentor = await User.findById(mentorId).lean();
  if (!mentor) throw notFound('Mentor no encontrado');
  const busy = await busyBetween(mentorId, studentId, new Date(y, m - 1, d), new Date(y, m - 1, d + 1));
  return slotsOfDay(mentor, busy, y, m, d, enforceSchedule).free;
}

export type DayAvailability = 'none' | 'few' | 'ok';

// Disponibilidad de cada día de un mes: none (sin turnos), few (pocos) u ok
export async function monthAvailability(mentorId: Id, studentId: Id, month: string, enforceSchedule = true) {
  const [y, m] = month.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) throw badRequest('Mes inválido (formato YYYY-MM)');
  const mentor = await User.findById(mentorId).lean();
  if (!mentor) throw notFound('Mentor no encontrado');
  const daysInMonth = new Date(y, m, 0).getDate();
  const busy = await busyBetween(mentorId, studentId, new Date(y, m - 1, 1), new Date(y, m, 1));

  const result: Record<string, { level: DayAvailability; free: number }> = {};
  for (let d = 1; d <= daysInMonth; d++) {
    const { free, total } = slotsOfDay(mentor, busy, y, m, d, enforceSchedule);
    // Pocos son: "2 o menos" o "un tercio o menos de los turnos del dia"
    const level: DayAvailability = free.length === 0 ? 'none' : free.length <= 2 || free.length * 3 <= total ? 'few' : 'ok';
    result[`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`] = { level, free: free.length };
  }
  return result;
}
