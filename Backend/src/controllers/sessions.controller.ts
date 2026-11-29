import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { SessionStatus, Session, Mentorship, Unavailability, Review, User, Topic } from '../models';
import { badRequest, conflict, forbidden, notFound } from '../utils/AppError';
import { assertObjectId, parseDate, searchRegex } from '../utils/helpers';
import { assertSlotFree, endOf, freeSlots, hasUnavailabilityOverlap, monthAvailability } from '../services/availability';
import { refreshMentorRating } from '../services/ratings';
import { logger } from '../utils/logger';
import { nameOf, notify, when } from '../services/notifications';

const POPULATE = [
  { path: 'mentorship', select: 'title description topics', populate: { path: 'topics', select: 'name' } },
  { path: 'mentor', select: 'firstName lastName avatar' },
  { path: 'student', select: 'firstName lastName avatar' },
];

function validLink(link: unknown) {
  const value = String(link ?? '').trim();
  if (!/^https?:\/\/\S+$/i.test(value)) throw badRequest('Ingresá un link válido (que empiece con http:// o https://)');
  return value;
}

/** Oculta el link de la reunión al alumno hasta que llegue la fecha y hora de la sesión */
function hideLinkForStudent<T extends { date: Date; meetingLink?: string }>(s: T, role: string): T {
  if (role === 'student' && new Date(s.date).getTime() > Date.now()) return { ...s, meetingLink: '', linkLocked: true };
  return s;
}

/** Filtro de búsqueda por mentoría, tema o nombre de la contraparte */
async function searchFilter(search: unknown, role: string) {
  const rx = searchRegex(search);
  if (!rx) return {};
  const topicIds = await Topic.find({ name: rx }).distinct('_id');
  const mentorshipIds = await Mentorship.find({ $or: [{ title: rx }, { description: rx }, { topics: { $in: topicIds } }] }).distinct('_id');
  const userIds = await User.find({ $or: [{ firstName: rx }, { lastName: rx }] }).distinct('_id');
  const other = role === 'mentor' ? 'student' : 'mentor';
  return { $or: [{ mentorship: { $in: mentorshipIds } }, { [other]: { $in: userIds } }] };
}

/** Datos de una sesión ya "populada" que se usan en los textos de las notificaciones */
function sessionInfo(populated: { mentorship?: unknown; mentor?: unknown }) {
  const mentorship = populated.mentorship as { title?: string } | null;
  const mentor = populated.mentor as { firstName: string; lastName: string } | null;
  return { title: mentorship?.title ?? 'la mentoría', mentorName: nameOf(mentor) };
}

const ownerField = (role: string) => (role === 'mentor' ? 'mentor' : 'student');

// ---------- Alumno ----------

/** Quién reserva y si se respeta el horario laboral (el mentor puede programar fuera de horario) */
async function slotContext(req: Request) {
  const mentorship = await Mentorship.findOne({ _id: assertObjectId(req.query.mentorshipId, 'Mentoría'), deleted: false });
  if (!mentorship) throw notFound('Mentoría no encontrada');
  if (req.user!.role === 'mentor') {
    if (String(mentorship.mentor) !== req.user!.id) throw forbidden();
    return { mentorship, studentId: assertObjectId(req.query.studentId, 'Alumno'), enforce: false };
  }
  return { mentorship, studentId: req.user!.id, enforce: true };
}

/** Horarios libres para solicitar una mentoría en un día dado */
export async function availableSlots(req: Request, res: Response) {
  const { mentorship, studentId, enforce } = await slotContext(req);
  res.json(await freeSlots(mentorship.mentor, studentId, String(req.query.day ?? ''), enforce));
}

/** Disponibilidad de cada día del mes, para marcar el calendario antes de elegir */
export async function availableMonth(req: Request, res: Response) {
  const { mentorship, studentId, enforce } = await slotContext(req);
  res.json(await monthAvailability(mentorship.mentor, studentId, String(req.query.month ?? ''), enforce));
}

export async function requestSession(req: Request, res: Response) {
  const { mentorshipId, date, message } = req.body ?? {};
  const mentorship = await Mentorship.findOne({ _id: assertObjectId(mentorshipId, 'Mentoría'), deleted: false });
  if (!mentorship) throw notFound('Mentoría no encontrada');
  const start = parseDate(date, 'Fecha y hora');
  await assertSlotFree({ mentorId: mentorship.mentor, studentId: req.user!.id, start });

  const session = await Session.create({
    mentorship: mentorship._id,
    mentor: mentorship.mentor,
    student: req.user!.id,
    date: start,
    endDate: endOf(start),
    message: String(message ?? '').trim(),
  });
  logger.info(`Solicitud ${session._id} creada por alumno ${req.user!.id}`);
  const student = await User.findById(req.user!.id).select('firstName lastName').lean();
  await notify(mentorship.mentor, {
    type: 'session_requested',
    title: `Nueva solicitud para "${mentorship.title}"`,
    message: `${nameOf(student)} pidió una sesión para el ${when(start)}.`,
    link: '/solicitudes',
  });
  res.status(201).json(await session.populate(POPULATE));
}

export async function rateSession(req: Request, res: Response) {
  const session = await Session.findById(assertObjectId(req.params.id));
  if (!session) throw notFound('Sesión no encontrada');
  if (String(session.student) !== req.user!.id) throw forbidden('Solo el alumno de la sesión puede calificarla');
  if (session.status !== 'finished') throw badRequest('Solo se pueden calificar sesiones finalizadas');
  if (session.reviewed || (await Review.exists({ session: session._id }))) throw conflict('Ya calificaste esta sesión');
  const rating = Number(req.body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw badRequest('La calificación debe ser de 1 a 5');

  const review = await Review.create({
    session: session._id,
    mentorship: session.mentorship,
    mentor: session.mentor,
    student: session.student,
    rating,
    comment: String(req.body?.comment ?? '').trim(),
  });
  session.reviewed = true;
  await session.save();
  await refreshMentorRating(session.mentor);
  res.status(201).json(review);
}

// ---------- Mentor ----------

/** Solicitudes pendientes recibidas por el mentor */
export async function pendingRequests(req: Request, res: Response) {
  const items = await Session.find({ mentor: req.user!.id, status: 'pending', date: { $gte: new Date() } })
    .populate(POPULATE)
    .sort({ date: 1 })
    .lean();
  res.json(items);
}

async function ownSessionAsMentor(req: Request) {
  const s = await Session.findById(assertObjectId(req.params.id));
  if (!s) throw notFound('Sesión no encontrada');
  if (String(s.mentor) !== req.user!.id) throw forbidden('Esta sesión no es tuya');
  return s;
}

export async function acceptRequest(req: Request, res: Response) {
  const s = await ownSessionAsMentor(req);
  if (s.status !== 'pending') throw badRequest('La solicitud ya fue respondida');
  if (s.date.getTime() <= Date.now()) throw badRequest('La fecha de la solicitud ya pasó');
  s.meetingLink = validLink(req.body?.meetingLink);
  // Por si mientras tanto se programó otra cosa en ese horario
  const clash = await Session.exists({
    _id: { $ne: s._id },
    status: 'scheduled',
    $or: [{ mentor: { $in: [s.mentor, s.student] } }, { student: { $in: [s.mentor, s.student] } }],
    date: { $lt: s.endDate },
    endDate: { $gt: s.date },
  });
  if (clash) throw conflict('Ya hay una sesión programada que se superpone con este horario');
  if (await hasUnavailabilityOverlap(s.mentor, s.date, s.endDate))
    throw conflict('Marcaste ese horario como fuera de servicio');
  s.status = 'scheduled';
  await s.save();
  // Otras solicitudes pendientes en el mismo horario del mentor se rechazan
  const overlapping = await Session.find({
    _id: { $ne: s._id }, mentor: s.mentor, status: 'pending', date: { $lt: s.endDate }, endDate: { $gt: s.date },
  }).populate<{ mentorship: { title: string } | null }>('mentorship', 'title');
  await Session.updateMany(
    { _id: { $in: overlapping.map((o) => o._id) } },
    { status: 'rejected', rejectionReason: 'El mentor ya ocupó ese horario con otra sesión.' },
  );

  const populated = await s.populate(POPULATE);
  const { title, mentorName } = sessionInfo(populated);
  await notify(s.student, {
    type: 'session_accepted',
    title: `Tu solicitud para "${title}" fue aceptada`,
    message: `${mentorName} confirmó la sesión del ${when(s.date)}. El link de la reunión se habilita en tu agenda a esa hora.`,
    link: '/agenda',
  });
  for (const o of overlapping)
    await notify(o.student, {
      type: 'session_rejected',
      title: `Tu solicitud para "${o.mentorship?.title ?? 'la mentoría'}" fue rechazada`,
      message: `${mentorName} ya ocupó el horario del ${when(o.date)} con otra sesión. Podés pedir otro horario.`,
      link: '/explorar',
    });
  res.json(populated);
}

export async function rejectRequest(req: Request, res: Response) {
  const s = await ownSessionAsMentor(req);
  if (s.status !== 'pending') throw badRequest('La solicitud ya fue respondida');
  const reason = String(req.body?.reason ?? '').trim().slice(0, 500);
  s.status = 'rejected';
  s.rejectionReason = reason;
  await s.save();
  const populated = await s.populate(POPULATE);
  const { title, mentorName } = sessionInfo(populated);
  await notify(s.student, {
    type: 'session_rejected',
    title: `Tu solicitud para "${title}" fue rechazada`,
    message: `${mentorName} no puede dar la sesión del ${when(s.date)}.${reason ? ` Motivo: ${reason.replace(/[.!?]*$/, '.')}` : ''} Podés pedir otro horario.`,
    link: '/explorar',
  });
  res.json({ message: 'Solicitud rechazada' });
}

export async function updateLink(req: Request, res: Response) {
  const s = await ownSessionAsMentor(req);
  if (s.status !== 'scheduled') throw badRequest('Solo se puede cambiar el link de sesiones programadas');
  s.meetingLink = validLink(req.body?.meetingLink);
  await s.save();
  res.json(await s.populate(POPULATE));
}

export async function finishSession(req: Request, res: Response) {
  const s = await ownSessionAsMentor(req);
  if (s.status !== 'scheduled') throw badRequest('Solo se pueden finalizar sesiones programadas');
  if (s.date.getTime() > Date.now()) throw badRequest('No podés finalizar una sesión que todavía no empezó');
  s.status = 'finished';
  await s.save();
  const populated = await s.populate(POPULATE);
  await notify(s.student, {
    type: 'session_finished',
    title: `Terminó tu sesión de "${sessionInfo(populated).title}"`,
    message: 'Ya podés calificarla desde tu historial.',
    link: '/historial',
  });
  res.json(populated);
}

/** Programar una sesión extra de una mentoría con el mismo alumno (sin nueva solicitud) */
export async function scheduleExtra(req: Request, res: Response) {
  const base = await ownSessionAsMentor(req);
  const mentorship = await Mentorship.findOne({ _id: base.mentorship, deleted: false });
  if (!mentorship) throw badRequest('La mentoría ya no existe');
  const start = parseDate(req.body?.date, 'Fecha y hora');
  await assertSlotFree({ mentorId: base.mentor, studentId: base.student, start, enforceSchedule: false });
  const link = req.body?.meetingLink ? validLink(req.body.meetingLink) : base.meetingLink;
  const s = await Session.create({
    mentorship: base.mentorship,
    mentor: base.mentor,
    student: base.student,
    date: start,
    endDate: endOf(start),
    status: 'scheduled',
    meetingLink: link,
  });
  const populated = await s.populate(POPULATE);
  await notify(s.student, {
    type: 'session_scheduled',
    title: `Nueva sesión de "${mentorship.title}"`,
    message: `${sessionInfo(populated).mentorName} programó otra sesión para el ${when(start)}.`,
    link: '/agenda',
  });
  res.status(201).json(populated);
}

// ---------- Ambos ----------

/** Historial: sesiones programadas y finalizadas */
export async function history(req: Request, res: Response) {
  const { status, sort, search } = req.query;
  const role = req.user!.role;
  const statuses: SessionStatus[] = status === 'finished' ? ['finished'] : status === 'scheduled' ? ['scheduled'] : ['scheduled', 'finished'];
  const items = await Session.find({
    [ownerField(role)]: req.user!.id,
    status: { $in: statuses },
    ...(await searchFilter(search, role)),
  })
    .populate(POPULATE)
    .sort({ date: sort === 'oldest' ? 1 : -1 })
    .lean();
  res.json(items.map((s) => hideLinkForStudent(s, role)));
}

/** Agenda: sesiones programadas + períodos fuera de servicio (para el calendario) */
export async function agenda(req: Request, res: Response) {
  const { sort, search } = req.query;
  const role = req.user!.role;
  const owner = new Types.ObjectId(req.user!.id);
  const [sessions, unavailability] = await Promise.all([
    Session.find({ [ownerField(role)]: owner, status: 'scheduled', ...(await searchFilter(search, role)) })
      .populate(POPULATE)
      .sort({ date: sort === 'farthest' ? -1 : 1 })
      .lean(),
    role === 'mentor' ? Unavailability.find({ mentor: owner }).sort({ from: 1 }).lean() : Promise.resolve([]),
  ]);
  res.json({ sessions: sessions.map((s) => hideLinkForStudent(s, role)), unavailability });
}
