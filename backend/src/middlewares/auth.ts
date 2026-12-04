import type { NextFunction, Request, Response } from 'express';
import { verifyToken, type AuthUser } from '../services/authService.js';
import { AppError } from '../utils/AppError.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError(401, 'UNAUTHORIZED', 'Debes iniciar sesión');
  req.user = verifyToken(token);
  next();
}

export function requireRole(...roles: AuthUser['rol'][]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.rol)) throw new AppError(403, 'FORBIDDEN', 'No tienes permisos para esta acción');
    next();
  };
}
