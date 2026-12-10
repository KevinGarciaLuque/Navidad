import bcrypt from 'bcryptjs';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool, withTransaction } from '../db/pool.js';
import { conflict, notFound } from '../utils/AppError.js';
import { audit } from './auditService.js';

export interface ClientInput {
  nombre: string;
  telefono?: string;
  maxEventos: number;
  venceEl: string | null;
  correo: string;
  password: string;
}
export type ClientPatch = Partial<Omit<ClientInput, 'correo'>> & { estado?: 'activo' | 'suspendido' };

export async function listClients() {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT c.id, c.nombre, c.telefono, c.estado, c.max_eventos,
            DATE_FORMAT(c.vence_el, '%Y-%m-%d') AS vence_el,
            (SELECT COUNT(*) FROM eventos e WHERE e.cliente_id = c.id) AS eventos,
            (SELECT u.correo FROM usuarios u WHERE u.cliente_id = c.id ORDER BY u.id LIMIT 1) AS correo
       FROM clientes c ORDER BY c.created_at DESC, c.id DESC`,
  );
  return rows.map((r) => ({
    id: r.id as number,
    nombre: r.nombre as string,
    telefono: (r.telefono as string | null) ?? '',
    estado: r.estado as 'activo' | 'suspendido',
    maxEventos: r.max_eventos as number,
    venceEl: r.vence_el as string | null,
    eventos: Number(r.eventos),
    correo: r.correo as string | null,
  }));
}

/** Crea el cliente y su usuario de acceso en una sola operación. */
export async function createClient(input: ClientInput, userId: number) {
  const hash = await bcrypt.hash(input.password, 12);
  const clientId = await withTransaction(async (conn) => {
    const [res] = await conn.execute<ResultSetHeader>(
      'INSERT INTO clientes (nombre, telefono, max_eventos, vence_el) VALUES (?, ?, ?, ?)',
      [input.nombre, input.telefono || null, input.maxEventos, input.venceEl],
    );
    try {
      await conn.execute(
        "INSERT INTO usuarios (nombre, correo, password_hash, rol, cliente_id) VALUES (?, ?, ?, 'cliente', ?)",
        [input.nombre, input.correo, hash, res.insertId],
      );
    } catch (err) {
      if ((err as { code?: string }).code === 'ER_DUP_ENTRY') {
        throw conflict('EMAIL_TAKEN', 'Ya existe un usuario con ese correo');
      }
      throw err;
    }
    return res.insertId;
  });
  await audit(userId, null, 'cliente_creado', { clienteId: clientId, nombre: input.nombre, correo: input.correo });
  return { id: clientId };
}

const COLUMNS = {
  nombre: 'nombre',
  telefono: 'telefono',
  maxEventos: 'max_eventos',
  venceEl: 'vence_el',
  estado: 'estado',
} as const;

export async function updateClient(clientId: number, patch: ClientPatch, userId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT id FROM clientes WHERE id = ?', [clientId]);
  if (!rows[0]) throw notFound('Cliente');

  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [key, column] of Object.entries(COLUMNS) as [keyof typeof COLUMNS, string][]) {
    if (patch[key] === undefined) continue;
    sets.push(`${column} = ?`);
    values.push(patch[key]);
  }
  if (sets.length) {
    await pool.execute(`UPDATE clientes SET ${sets.join(', ')} WHERE id = ?`, [...values, clientId] as never[]);
  }
  if (patch.password) {
    await pool.execute('UPDATE usuarios SET password_hash = ? WHERE cliente_id = ?', [
      await bcrypt.hash(patch.password, 12),
      clientId,
    ]);
  }
  const { password, ...visible } = patch;
  await audit(userId, null, 'cliente_editado', { clienteId: clientId, ...visible, cambioClave: !!password });
  return { ok: true };
}
