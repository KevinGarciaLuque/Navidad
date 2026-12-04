/**
 * UUID v4. `crypto.randomUUID` solo existe en contextos seguros (HTTPS); en pruebas
 * por la red local (http://192.168…) se genera con getRandomValues.
 */
export function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Cantidad de caracteres visibles (un emoji cuenta como uno), igual que el servidor. */
export function visibleLength(text: string): number {
  return [...text].length;
}
