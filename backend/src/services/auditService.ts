import { pool, type Queryable } from '../db/pool.js';

/** Registra una acción en la bitácora. Nunca interrumpe la operación principal. */
export async function audit(
  usuarioId: number | null,
  eventoId: number | null,
  accion: string,
  detalles?: Record<string, unknown>,
  q: Queryable = pool,
): Promise<void> {
  try {
    await q.execute('INSERT INTO bitacora (usuario_id, evento_id, accion, detalles) VALUES (?, ?, ?, ?)', [
      usuarioId,
      eventoId,
      accion,
      detalles ? JSON.stringify(detalles) : null,
    ]);
  } catch (err) {
    console.error('No se pudo registrar en bitácora:', (err as Error).message);
  }
}

export async function listAudit(eventoId: number, limit = 200) {
  const [rows] = await pool.query(
    `SELECT b.id, b.accion, b.detalles, b.fecha, u.nombre AS usuario
       FROM bitacora b LEFT JOIN usuarios u ON u.id = b.usuario_id
      WHERE b.evento_id = ? ORDER BY b.fecha DESC, b.id DESC LIMIT ?`,
    [eventoId, Math.min(Math.max(limit, 1), 1000)],
  );
  return rows;
}
