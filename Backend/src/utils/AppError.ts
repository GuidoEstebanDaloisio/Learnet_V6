/** Error "esperado" con código HTTP, para responder al cliente con un mensaje claro. */
export class AppError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (msg: string, details?: unknown) => new AppError(400, msg, details);
export const unauthorized = (msg = 'No autenticado') => new AppError(401, msg);
export const forbidden = (msg = 'No tenés permisos para esta acción') => new AppError(403, msg);
export const notFound = (msg = 'Recurso no encontrado') => new AppError(404, msg);
export const conflict = (msg: string) => new AppError(409, msg);
