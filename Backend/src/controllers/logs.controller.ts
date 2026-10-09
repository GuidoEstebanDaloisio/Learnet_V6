import { Request, Response } from 'express';
import { logger } from '../utils/logger';

/** Recibe errores ocurridos en el frontend y los registra en logs/error.log */
export function clientLog(req: Request, res: Response) {
  const { message, extra, url, userAgent } = req.body ?? {};
  logger.error(`[frontend] ${String(message ?? 'Error sin mensaje').slice(0, 500)}`, {
    url: String(url ?? '').slice(0, 300),
    userAgent: String(userAgent ?? '').slice(0, 300),
    extra,
    user: req.user?.id,
  });
  res.status(204).end();
}
