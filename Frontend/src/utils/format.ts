import dayjs from 'dayjs';
import 'dayjs/locale/es';
import relativeTime from 'dayjs/plugin/relativeTime';
import { env } from '../config/env';
import type { User, UserRef } from '../types';

dayjs.extend(relativeTime);
dayjs.locale('es');

export const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const DAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export const fullName = (u?: UserRef | User) => (u ? `${u.firstName} ${u.lastName}` : 'Usuario eliminado');
export const fmtDate = (d?: string | Date) => (d ? dayjs(d).format('DD/MM/YYYY') : '-');
/** Las fechas de nacimiento se guardan como día calendario (00:00 UTC): se toma solo la parte YYYY-MM-DD */
export const birthDay = (d: string) => dayjs(d.slice(0, 10));
export const fmtBirth = (d?: string) => (d ? birthDay(d).format('DD/MM/YYYY') : '-');
export const fmtDateTime = (d?: string | Date) => (d ? dayjs(d).format('ddd DD/MM/YYYY · HH:mm') : '-');
/** "hace 5 minutos", "hace 2 días" */
export const fmtAgo = (d: string | Date) => dayjs(d).fromNow();
export const fmtTime = (d: string | Date) => dayjs(d).format('HH:mm');

/** Texto de un período fuera de servicio: "Todo el día", "de 09:00 a 13:00" o desde/hasta en días distintos */
export function fmtPeriod(p: { from: string; to: string; allDay?: boolean }) {
  const from = dayjs(p.from);
  const to = dayjs(p.to);
  if (p.allDay) return `Todo el día, ${from.format('dddd DD/MM/YYYY')}`;
  if (from.isSame(to.subtract(1, 'minute'), 'day')) return `${from.format('dddd DD/MM/YYYY')}, de ${from.format('HH:mm')} a ${to.format('HH:mm')}`;
  return `Desde ${fmtDateTime(p.from)} hasta ${fmtDateTime(p.to)}`;
}
export const fmtPrice = (n?: number) =>
  n === undefined ? '-' : new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);

export const avatarUrl = (path?: string | null) => (path ? (path.startsWith('http') ? path : `${env.uploadsUrl}${path}`) : undefined);

export const sessionStatusLabel: Record<string, string> = {
  pending: 'Pendiente',
  scheduled: 'Programada',
  finished: 'Finalizada',
  rejected: 'Rechazada',
  cancelled: 'Cancelada',
};
export const roleLabel: Record<string, string> = { admin: 'Administrador', mentor: 'Mentor', student: 'Alumno' };
