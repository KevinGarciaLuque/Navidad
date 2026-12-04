import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { badRequest } from '../utils/AppError.js';

type Source = 'body' | 'query' | 'params';

/** Valida y reemplaza req[source] con el resultado ya saneado por Zod. */
export function validate(schema: ZodType, source: Source = 'body') {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const fields = result.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message }));
      throw badRequest(fields[0]?.mensaje ?? 'Datos inválidos', fields);
    }
    if (source === 'query') {
      Object.defineProperty(req, 'query', { value: result.data, writable: true, configurable: true });
    } else {
      (req as unknown as Record<Source, unknown>)[source] = result.data;
    }
    next();
  };
}
