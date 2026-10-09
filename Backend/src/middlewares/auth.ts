import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User, Role } from '../models';
import { unauthorized, forbidden } from '../utils/AppError';

export interface AuthUser {
  id: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

function readToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return null;
}

async function decode(token: string): Promise<AuthUser> {
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(token, env.jwtSecret) as jwt.JwtPayload;
  } catch {
    throw unauthorized('Sesión inválida o expirada. Volvé a iniciar sesión.');
  }
  // Verifica que el usuario siga existiendo (pudo haber sido eliminado por un admin)
  const user = await User.findById(payload.sub).select('role').lean();
  if (!user) throw unauthorized('El usuario ya no existe');
  return { id: String(user._id), role: user.role as Role };
}

/** Exige un JWT válido en el header Authorization: Bearer <token> */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (!token) throw unauthorized();
  req.user = await decode(token);
  next();
}

/** Si viene un token lo valida, pero permite el acceso anónimo (ej: explorar mentores). */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (token) {
    try {
      req.user = await decode(token);
    } catch {
      /* anónimo */
    }
  }
  next();
}

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw unauthorized();
    if (!roles.includes(req.user.role)) throw forbidden();
    next();
  };
