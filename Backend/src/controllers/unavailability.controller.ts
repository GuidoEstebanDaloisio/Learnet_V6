import { Request, Response } from 'express';
import { Unavailability, Session } from '../models';
import { badRequest, conflict, forbidden, notFound } from '../utils/AppError';
import { assertObjectId, formatDate, parseDate } from '../utils/helpers';

// Marcar ausencia (día completo o rango)
export async function createUnavailability(req: Request, res: Response) {
  const body = req.body ?? {};
  let from: Date;
  let to: Date;
  const allDay = body.day !== undefined;
  if (allDay) {
    const [y, m, d] = String(body.day).split('-').map(Number);
    if (!y || !m || !d) throw badRequest('Día inválido');
    from = new Date(y, m - 1, d, 0, 0); // en la zona horaria de la app
    to = new Date(y, m - 1, d + 1, 0, 0); // hasta las 23:59
  } else {
    from = parseDate(body.from, 'Desde');
    to = parseDate(body.to, 'Hasta');
  }
  if (to <= from) throw badRequest('"Hasta" debe ser posterior a "Desde"');
  if (to.getTime() <= Date.now()) throw badRequest('El período debe ser futuro');

  // Revisar choques solo desde ahora (lo anterior no importa)
  const checkFrom = new Date(Math.max(from.getTime(), Date.now()));
  const busy = await Session.findOne({
    mentor: req.user!.id,
    status: { $in: ['pending', 'scheduled'] },
    date: { $lt: to },
    endDate: { $gt: checkFrom },
  }).lean();
  if (busy)
    throw conflict(
      `Tenés una sesión ${busy.status === 'pending' ? 'solicitada' : 'programada'} en ese período (${formatDate(busy.date)}). Resolvela antes.`,
    );
  const overlap = await Unavailability.exists({ mentor: req.user!.id, from: { $lt: to }, to: { $gt: from } });
  if (overlap) throw conflict('Ya marcaste parte de ese período como fuera de servicio');

  const item = await Unavailability.create({ mentor: req.user!.id, from, to, allDay });
  res.status(201).json(item);
}

// Quitar ausencia (de nuevo disponible)
export async function deleteUnavailability(req: Request, res: Response) {
  const item = await Unavailability.findById(assertObjectId(req.params.id));
  if (!item) throw notFound();
  if (String(item.mentor) !== req.user!.id) throw forbidden();
  await item.deleteOne();
  res.json({ message: 'Volviste a estar disponible en ese período' });
}
