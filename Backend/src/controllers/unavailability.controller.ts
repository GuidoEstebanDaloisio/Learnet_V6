import { Request, Response } from 'express';
import { Unavailability, Session } from '../models';
import { badRequest, conflict, forbidden, notFound } from '../utils/AppError';
import { assertObjectId, formatDate, parseDate } from '../utils/helpers';
import { endOf } from '../services/availability';

/**
 * Indicar período fuera de servicio. Dos modos:
 * - { date }        -> un turno puntual (fecha y hora, dura lo mismo que una sesión)
 * - { from, to }    -> un rango desde/hasta
 */
export async function createUnavailability(req: Request, res: Response) {
  const body = req.body ?? {};
  let from: Date;
  let to: Date;
  if (body.date) {
    from = parseDate(body.date, 'Fecha y hora');
    to = endOf(from);
  } else {
    from = parseDate(body.from, 'Desde');
    to = parseDate(body.to, 'Hasta');
  }
  if (to <= from) throw badRequest('"Hasta" debe ser posterior a "Desde"');
  if (to.getTime() <= Date.now()) throw badRequest('El período debe ser futuro');

  const busy = await Session.findOne({
    mentor: req.user!.id,
    status: { $in: ['pending', 'scheduled'] },
    date: { $lt: to },
    endDate: { $gt: from },
  }).lean();
  if (busy)
    throw conflict(
      `Tenés una sesión ${busy.status === 'pending' ? 'solicitada' : 'programada'} en ese período (${formatDate(busy.date)}). Resolvela antes.`,
    );
  const overlap = await Unavailability.exists({ mentor: req.user!.id, from: { $lt: to }, to: { $gt: from } });
  if (overlap) throw conflict('Ya marcaste parte de ese período como fuera de servicio');

  const item = await Unavailability.create({ mentor: req.user!.id, from, to });
  res.status(201).json(item);
}

/** Volver a ponerse como disponible en ese período */
export async function deleteUnavailability(req: Request, res: Response) {
  const item = await Unavailability.findById(assertObjectId(req.params.id));
  if (!item) throw notFound();
  if (String(item.mentor) !== req.user!.id) throw forbidden();
  await item.deleteOne();
  res.json({ message: 'Volviste a estar disponible en ese período' });
}
