import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const skip = () => env.NODE_ENV === 'test';
const message = (texto: string) => ({ error: { code: 'RATE_LIMITED', message: texto } });

/** Login: protege contra fuerza bruta. */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip,
  message: message('Demasiados intentos. Espera unos minutos.'),
});

/**
 * Envío de Post-it. En el auditorio, todos los celulares suelen salir por la misma IP
 * pública del Wi-Fi del salón, por eso el límite es amplio; los duplicados se frenan
 * con el identificador de envío.
 */
export const submitLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 150,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: message('Hay muchos envíos en este momento. Intenta de nuevo en unos segundos.'),
});

/** Reservas: suficiente para un cliente real, corta el envío masivo. */
export const reservationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: message('Recibimos varias reservas desde tu conexión. Espera unos minutos.'),
});

/** Límite general de la API. */
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 1200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip,
  message: message('Demasiadas solicitudes.'),
});
