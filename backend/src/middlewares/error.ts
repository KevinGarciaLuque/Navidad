import type { NextFunction, Request, Response } from 'express';
import { isProd } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Ruta no encontrada' } });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  const e = err as { type?: string; status?: number; message?: string };
  if (e.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'JSON inválido' } });
    return;
  }
  if (e.type === 'entity.too.large') {
    res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'La solicitud es demasiado grande' } });
    return;
  }
  console.error('Error no controlado:', err);
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: isProd ? 'Ocurrió un error inesperado' : String(e.message ?? err) },
  });
}
