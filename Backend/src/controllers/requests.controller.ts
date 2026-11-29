import { Request, Response } from 'express';
import { AdminRequest, User } from '../models';
import { badRequest, notFound } from '../utils/AppError';
import { assertObjectId, searchRegex, sortDir } from '../utils/helpers';
import { createTopicRecord } from './topics.controller';
import { deleteUserCascade } from './users.controller';
import { notify, notifyAdmins } from '../services/notifications';

const fullName = (u: { firstName: string; lastName: string }) => `${u.firstName} ${u.lastName}`;

/** Denunciar a un usuario (cualquier usuario logueado, a otro que no sea él mismo) */
export async function createReport(req: Request, res: Response) {
  const reportedId = assertObjectId(req.body?.reportedUser, 'Usuario denunciado');
  if (reportedId === req.user!.id) throw badRequest('No podés denunciarte a vos mismo');
  const message = String(req.body?.message ?? '').trim();
  if (message.length < 10) throw badRequest('Explicá el motivo de la denuncia (mínimo 10 caracteres)');
  const [reported, requester] = await Promise.all([User.findById(reportedId), User.findById(req.user!.id)]);
  if (!reported) throw notFound('Usuario no encontrado');
  const r = await AdminRequest.create({
    type: 'report',
    requester: req.user!.id,
    requesterName: fullName(requester!),
    reportedUser: reportedId,
    reportedUserName: fullName(reported),
    message,
  });
  await notifyAdmins({
    type: 'admin_request',
    title: `Nueva denuncia: ${fullName(requester!)} denunció a ${fullName(reported)}`,
    message: message.length > 140 ? `${message.slice(0, 140)}…` : message,
    link: '/admin/solicitudes?filters=pending,report',
  });
  res.status(201).json(r);
}

/** Mentor solicita un tema nuevo */
export async function createTopicRequest(req: Request, res: Response) {
  const topicName = String(req.body?.topicName ?? '').trim();
  const topicDescription = String(req.body?.topicDescription ?? '').trim();
  if (!topicName) throw badRequest('Ingresá el nombre del tema propuesto');
  if (!topicDescription) throw badRequest('Ingresá el ámbito de uso / descripción');
  const requester = await User.findById(req.user!.id);
  const r = await AdminRequest.create({
    type: 'topic',
    requester: req.user!.id,
    requesterName: fullName(requester!),
    topicName,
    topicDescription,
  });
  await notifyAdmins({
    type: 'admin_request',
    title: `Nuevo pedido de tema: "${topicName}"`,
    message: `Lo pidió ${fullName(requester!)}. ${topicDescription}`,
    link: '/admin/solicitudes?filters=pending,topic',
  });
  res.status(201).json(r);
}

/**
 * Listado para admins. Filtros combinables (separados por coma):
 * pending, completed (estado) y report, topic (tipo)
 */
export async function listRequests(req: Request, res: Response) {
  const filters = String(req.query.filters ?? '').split(',').filter(Boolean);
  const statuses = filters.filter((f) => f === 'pending' || f === 'completed');
  const types = filters.filter((f) => f === 'report' || f === 'topic');
  const query: Record<string, unknown> = {};
  if (statuses.length) query.status = statuses.includes('completed') ? { $in: [...statuses, 'rejected'] } : { $in: statuses };
  if (types.length) query.type = { $in: types };
  const rx = searchRegex(req.query.search);
  if (rx) query.$or = [{ requesterName: rx }, { reportedUserName: rx }, { topicName: rx }, { message: rx }];

  const items = await AdminRequest.find(query).sort({ createdAt: sortDir(req.query.sort) }).lean();
  res.json(items);
}

export async function getRequest(req: Request, res: Response) {
  const r = await AdminRequest.findById(assertObjectId(req.params.id))
    .populate('requester', 'firstName lastName email avatar role')
    .populate('reportedUser', 'firstName lastName email avatar role')
    .populate('resolvedBy', 'firstName lastName')
    .lean();
  if (!r) throw notFound('Solicitud no encontrada');
  res.json(r);
}

async function pendingRequest(id: unknown) {
  const r = await AdminRequest.findById(assertObjectId(id));
  if (!r) throw notFound('Solicitud no encontrada');
  if (r.status !== 'pending') throw badRequest('La solicitud ya fue resuelta');
  return r;
}

async function close(r: InstanceType<typeof AdminRequest>, adminId: string, status: 'completed' | 'rejected') {
  r.status = status;
  r.resolvedBy = adminId as never;
  r.resolvedAt = new Date();
  await r.save();
  return r;
}

export async function completeRequest(req: Request, res: Response) {
  const r = await pendingRequest(req.params.id);
  res.json(await close(r, req.user!.id, 'completed'));
}

/** Rechaza una solicitud. Para los pedidos de tema el motivo es obligatorio y se le avisa al mentor. */
export async function rejectRequest(req: Request, res: Response) {
  const r = await pendingRequest(req.params.id);
  const reason = String(req.body?.reason ?? '').trim();
  if (r.type === 'topic') {
    if (reason.length < 5) throw badRequest('Escribí el motivo del rechazo (mínimo 5 caracteres)');
    r.rejectionReason = reason;
  }
  await close(r, req.user!.id, 'rejected');
  if (r.type === 'topic')
    await notify(r.requester, {
      type: 'topic_rejected',
      title: `Tu pedido del tema "${r.topicName}" fue rechazado`,
      message: `Motivo: ${reason}`,
      link: '/mis-mentorias',
    });
  res.json(r);
}

/** Acepta un pedido de tema: crea el tema (con los datos posiblemente editados por el admin) */
export async function acceptTopicRequest(req: Request, res: Response) {
  const r = await pendingRequest(req.params.id);
  if (r.type !== 'topic') throw badRequest('La solicitud no es un pedido de tema');
  const topic = await createTopicRecord(req.body?.name ?? r.topicName, req.body?.description ?? r.topicDescription);
  await close(r, req.user!.id, 'completed');
  const renamed = topic.name !== r.topicName;
  await notify(r.requester, {
    type: 'topic_accepted',
    title: `Tu pedido de tema fue aprobado: "${topic.name}"`,
    message: renamed
      ? `Lo agregamos con el nombre "${topic.name}" (pediste "${r.topicName}"). Ya podés usarlo en tus mentorías.`
      : 'Ya podés usarlo en tus mentorías.',
    link: '/mis-mentorias',
  });
  res.json({ request: r, topic });
}

/** Elimina al usuario denunciado y cierra la denuncia */
export async function deleteReportedUser(req: Request, res: Response) {
  const r = await pendingRequest(req.params.id);
  if (r.type !== 'report' || !r.reportedUser) throw badRequest('La solicitud no es una denuncia');
  const target = await User.findById(r.reportedUser).lean();
  if (!target) throw notFound('El usuario denunciado ya no existe');
  if (target.role === 'admin') throw badRequest('Para eliminar un administrador usá el listado de usuarios');
  await deleteUserCascade(String(r.reportedUser));
  await close(r, req.user!.id, 'completed');
  res.json({ message: 'Usuario eliminado y denuncia finalizada' });
}
