import { corsOrigins, isProd } from './env.js';

const patterns = corsOrigins.map((o) =>
  o.includes('*') ? new RegExp('^' + o.split('*').map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[a-z0-9-]+') + '$', 'i') : o,
);

// En desarrollo se aceptan direcciones de la red local para probar desde celulares.
const PRIVATE_NETWORK =
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;

/** Permite orígenes exactos o con comodín (p. ej. https://*.vercel.app). */
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true; // herramientas del servidor, curl, mismo origen
  if (!isProd && PRIVATE_NETWORK.test(origin)) return true;
  return patterns.some((p) => (typeof p === 'string' ? p === origin : p.test(origin)));
}

export function corsOriginCallback(origin: string | undefined, cb: (err: Error | null, allow?: boolean) => void) {
  cb(null, isAllowedOrigin(origin));
}
