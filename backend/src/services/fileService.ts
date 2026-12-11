import { randomUUID } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/pool.js';
import { AppError, conflict, notFound } from '../utils/AppError.js';

const MB = 1024 * 1024;
const MAX_FILES = 40;
const MAX_TOTAL = 60 * MB;

export const UPLOAD_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'audio/mpeg'];

/** Identifica el tipo por los primeros bytes: no se confía en la cabecera que envía el navegador. */
export function sniff(b: Buffer): string | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (b.toString('ascii', 0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'audio/mpeg';
  return null;
}

export async function saveFile(eventId: number, data: Buffer) {
  const mime = Buffer.isBuffer(data) ? sniff(data) : null;
  if (!mime) throw new AppError(415, 'UNSUPPORTED_FILE', 'Solo se admiten fotos JPG, PNG, WEBP o música MP3');
  const [[usage]] = await pool.execute<RowDataPacket[]>(
    'SELECT COUNT(*) AS n, COALESCE(SUM(tamano), 0) AS total FROM archivos WHERE evento_id = ?',
    [eventId],
  );
  if (Number(usage.n) >= MAX_FILES || Number(usage.total) + data.length > MAX_TOTAL) {
    throw conflict('STORAGE_FULL', 'Este evento alcanzó su límite de archivos. Guarda la invitación quitando los que no uses.');
  }
  const id = randomUUID();
  await pool.query('INSERT INTO archivos (id, evento_id, mime, tamano, datos) VALUES (?, ?, ?, ?, ?)', [
    id,
    eventId,
    mime,
    data.length,
    data,
  ]);
  return { id, mime };
}

export async function getFile(id: string) {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT mime, datos FROM archivos WHERE id = ?', [id]);
  if (!rows[0]) throw notFound('Archivo');
  return { mime: rows[0].mime as string, data: rows[0].datos as Buffer };
}

/** Borra los archivos del evento que la invitación ya no usa. */
export async function pruneFiles(eventId: number, keep: string[]) {
  // Margen de 10 minutos: no borra algo recién subido desde otra pestaña y aún sin guardar.
  const where = 'evento_id = ? AND created_at < UTC_TIMESTAMP(3) - INTERVAL 10 MINUTE';
  if (keep.length) await pool.query(`DELETE FROM archivos WHERE ${where} AND id NOT IN (?)`, [eventId, keep]);
  else await pool.query(`DELETE FROM archivos WHERE ${where}`, [eventId]);
}
