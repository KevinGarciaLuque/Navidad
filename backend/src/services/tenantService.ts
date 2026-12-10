import type { RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';
import { AppError, notFound } from '../utils/AppError.js';

export interface Tenant {
  /** NULL = dueño de la plataforma (ve todo). Un número = cliente, ve solo lo suyo. */
  clienteId: number | null;
}

/** Condición SQL: el cliente está activo y no ha vencido. Requiere el alias `c`. */
export const CLIENT_ACTIVE_SQL = "(c.estado = 'activo' AND (c.vence_el IS NULL OR c.vence_el >= CURRENT_DATE))";

/**
 * Consulta en la base de datos (no en el token) a qué cliente pertenece el usuario,
 * para que suspender una cuenta tenga efecto inmediato.
 */
export async function resolveTenant(userId: number): Promise<Tenant> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT u.rol, u.estado, u.cliente_id, ${CLIENT_ACTIVE_SQL} AS cliente_activo
       FROM usuarios u LEFT JOIN clientes c ON c.id = u.cliente_id
      WHERE u.id = ?`,
    [userId],
  );
  const u = rows[0];
  if (!u || u.estado !== 'activo') throw new AppError(401, 'INVALID_TOKEN', 'Sesión inválida o expirada');
  if (u.cliente_id === null) {
    // Un usuario de tipo cliente sin cliente asignado no debe heredar acceso total.
    if (u.rol === 'cliente') throw new AppError(403, 'FORBIDDEN', 'Tu cuenta no está asignada a ningún cliente');
    return { clienteId: null };
  }
  if (!u.cliente_activo) {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Tu cuenta está suspendida o vencida. Comunícate con el proveedor.');
  }
  return { clienteId: u.cliente_id as number };
}

/** Responde 404 (y no 403) para no revelar que el evento de otro cliente existe. */
export async function assertEventAccess(eventId: number, tenant: Tenant) {
  if (tenant.clienteId === null) return;
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT 1 FROM eventos WHERE id = ? AND cliente_id = ?', [
    eventId,
    tenant.clienteId,
  ]);
  if (!rows[0]) throw notFound('Evento');
}

export async function assertMessageAccess(messageId: number, tenant: Tenant) {
  if (tenant.clienteId === null) return;
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT 1 FROM mensajes m JOIN eventos e ON e.id = m.evento_id WHERE m.id = ? AND e.cliente_id = ?',
    [messageId, tenant.clienteId],
  );
  if (!rows[0]) throw notFound('Mensaje');
}

/** El acceso público de un evento se apaga si su cliente está suspendido o vencido. */
export async function assertEventAvailable(codigo: string) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT e.cliente_id, ${CLIENT_ACTIVE_SQL} AS activo
       FROM eventos e LEFT JOIN clientes c ON c.id = e.cliente_id
      WHERE e.codigo_acceso = ?`,
    [codigo],
  );
  if (!rows[0] || (rows[0].cliente_id !== null && !rows[0].activo)) throw notFound('Evento');
}
