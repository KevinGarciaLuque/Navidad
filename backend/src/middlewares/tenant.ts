import type { NextFunction, Request, Response } from 'express';
import { assertEventAccess, assertMessageAccess, resolveTenant, type Tenant } from '../services/tenantService.js';
import { AppError } from '../utils/AppError.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      tenant?: Tenant;
    }
  }
}

export async function loadTenant(req: Request, _res: Response, next: NextFunction) {
  req.tenant = await resolveTenant(req.user!.id);
  next();
}

const guard = (check: (id: number, tenant: Tenant) => Promise<void>) =>
  async (req: Request, _res: Response, next: NextFunction) => {
    const id = Number(req.params.id);
    // Un id mal formado lo rechaza después la validación de la ruta.
    if (Number.isInteger(id) && id > 0) await check(id, req.tenant!);
    next();
  };

export const ownEvent = guard(assertEventAccess);
export const ownMessage = guard(assertMessageAccess);

export function platformOnly(req: Request, _res: Response, next: NextFunction) {
  if (req.tenant?.clienteId !== null) throw new AppError(403, 'FORBIDDEN', 'No tienes permisos para esta acción');
  next();
}
