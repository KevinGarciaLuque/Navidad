import mysql, { type Pool, type PoolConnection } from 'mysql2/promise';
import { env } from '../config/env.js';
import { authOptions } from './options.js';

export type Queryable = Pool | PoolConnection;

export const pool: Pool = mysql.createPool({
  uri: env.DATABASE_URL,
  connectionLimit: 20,
  waitForConnections: true,
  queueLimit: 0,
  timezone: 'Z',
  charset: 'UTF8MB4_UNICODE_CI',
  enableKeepAlive: true,
  ...authOptions(env.DATABASE_URL),
});

// Todas las fechas se guardan en UTC.
pool.on('connection', (conn) => {
  conn.query("SET time_zone = '+00:00'");
});

const RETRYABLE = new Set(['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT']);

/** Ejecuta `fn` en una transacción; reintenta ante interbloqueos. */
export async function withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>, retries = 3): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await fn(conn);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback().catch(() => undefined);
      const code = (err as { code?: string }).code;
      if (code && RETRYABLE.has(code) && attempt < retries) {
        await new Promise((r) => setTimeout(r, 20 * attempt + Math.random() * 30));
        continue;
      }
      throw err;
    } finally {
      conn.release();
    }
  }
}
