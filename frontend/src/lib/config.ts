/**
 * URL del backend. En producción se define VITE_API_URL (Railway).
 * En desarrollo, si no está definida, se usa el mismo host en el puerto 4000:
 * así funciona tanto en la computadora como en un celular de la misma red.
 */
const fromEnv = import.meta.env.VITE_API_URL as string | undefined;
export const API_URL = (fromEnv || `${location.protocol}//${location.hostname}:4000`).replace(/\/$/, '');

/** URL pública del sitio (para los códigos QR). */
const publicFromEnv = import.meta.env.VITE_PUBLIC_URL as string | undefined;
export const PUBLIC_URL = (publicFromEnv || location.origin).replace(/\/$/, '');

export const participateUrl = (codigo: string) => `${PUBLIC_URL}/participar/${encodeURIComponent(codigo)}`;
