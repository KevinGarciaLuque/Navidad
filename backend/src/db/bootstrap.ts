import type { RowDataPacket } from 'mysql2/promise';
import { env } from '../config/env.js';
import { createUser } from '../services/authService.js';
import { pool } from './pool.js';

/**
 * Primer arranque en producción: si aún no existe ningún usuario y están definidas
 * ADMIN_EMAIL y ADMIN_PASSWORD, crea el administrador inicial. No hace nada después.
 */
export async function ensureInitialAdmin() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) return;
  const [rows] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM usuarios');
  if (Number(rows[0].n) > 0) return;
  if (env.ADMIN_PASSWORD.length < 10) {
    console.warn('⚠ ADMIN_PASSWORD debe tener al menos 10 caracteres: no se creó el administrador inicial.');
    return;
  }
  await createUser(env.ADMIN_NAME, env.ADMIN_EMAIL.toLowerCase(), env.ADMIN_PASSWORD, 'admin');
  console.log(`✓ Administrador inicial creado: ${env.ADMIN_EMAIL}`);
}
