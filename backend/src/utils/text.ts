const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g;
const HTML_TAGS = /<\/?[a-zA-Z!][^>]*>/g;

/** Texto multilínea: quita etiquetas HTML y caracteres de control, normaliza espacios. */
export function cleanMultiline(input: string): string {
  return input
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(HTML_TAGS, '')
    .replace(CONTROL_CHARS, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Texto de una línea (nombres, títulos). */
export function cleanLine(input: string): string {
  return input.normalize('NFC').replace(HTML_TAGS, '').replace(CONTROL_CHARS, '').replace(/\s+/g, ' ').trim();
}

/** Longitud visible en caracteres (los emojis cuentan como uno). */
export function visibleLength(input: string): number {
  return [...input].length;
}

/** Evita la inyección de fórmulas al abrir el CSV en Excel. */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function randomCode(length = 6): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}
