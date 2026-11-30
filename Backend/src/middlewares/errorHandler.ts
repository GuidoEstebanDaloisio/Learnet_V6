import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { MulterError } from 'multer';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';
import { safeUrl } from '../utils/helpers';

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ message: `Ruta no encontrada: ${req.method} ${safeUrl(req.originalUrl)}` });
}

// Manejo central de errores: responde un mensaje claro y loguea los inesperados
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  const ctx = `${req.method} ${safeUrl(req.originalUrl)} user=${req.user?.id ?? 'anon'}`;

  if (err instanceof AppError) {
    if (err.status >= 500) logger.error(`${ctx} -> ${err.message}`, { stack: err.stack });
    else logger.warn(`${ctx} -> ${err.status} ${err.message}`);
    return res.status(err.status).json({ message: err.message, details: err.details });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => e.message);
    logger.warn(`${ctx} -> validación: ${details.join('; ')}`);
    return res.status(400).json({ message: 'Datos inválidos', details });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: `Valor inválido para ${err.path}` });
  }
  if (err instanceof MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'La imagen es demasiado grande' : err.message;
    return res.status(400).json({ message });
  }
  if (typeof err === 'object' && err && (err as { code?: number }).code === 11000) {
    const key = Object.keys((err as { keyValue?: object }).keyValue ?? {})[0] ?? 'campo';
    return res.status(409).json({ message: `Ya existe un registro con ese ${key}` });
  }

  const e = err instanceof Error ? err : new Error(String(err));
  logger.error(`${ctx} -> ${e.message}`, { stack: e.stack });
  res.status(500).json({ message: 'Error interno del servidor' });
}
