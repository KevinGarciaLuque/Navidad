import { randomUUID } from 'node:crypto';
import type { RowDataPacket } from 'mysql2';
import { pool } from '../src/db/pool.js';
import { attachIo } from '../src/realtime/notifier.js';
import { createUser, signToken } from '../src/services/authService.js';
import { createEvent } from '../src/services/eventService.js';
import { submitMessage } from '../src/services/messageService.js';
import type { PostitColor } from '../src/config/constants.js';

export const ADMIN = { correo: 'pruebas@hospitalmaria.local', password: 'ClaveDePrueba2026!' };

let adminId: number | null = null;
export async function getAdmin() {
  if (adminId === null) {
    const [rows] = await pool.execute<RowDataPacket[]>('SELECT id FROM usuarios WHERE correo = ?', [ADMIN.correo]);
    adminId = rows[0]?.id ?? (await createUser('Admin Pruebas', ADMIN.correo, ADMIN.password));
  }
  const id = adminId!;
  return { id, token: signToken({ id, nombre: 'Admin Pruebas', correo: ADMIN.correo, rol: 'admin' }) };
}

let seq = 0;
export async function newEvent(capacidad: number, opts: { moderacion?: boolean; abrir?: boolean } = {}) {
  const { id: userId } = await getAdmin();
  const codigo = `T${Date.now().toString(36).toUpperCase()}${(seq++).toString(36).toUpperCase()}`;
  const d = await createEvent({ nombre: `Prueba ${codigo}`, capacidad, codigo, moderacion: opts.moderacion ?? false }, userId);
  if (opts.abrir !== false) await pool.execute("UPDATE eventos SET estado = 'activo' WHERE id = ?", [d.event.id]);
  return { id: d.event.id, codigo, userId };
}

const COLORS: PostitColor[] = ['amarillo', 'rosa', 'verde', 'azul', 'lila', 'naranja', 'rojo'];
export function submit(codigo: string, i: number, identificadorEnvio = randomUUID()) {
  return submitMessage(codigo, {
    nombre: `Participante ${i}`,
    mensaje: `Mi pequeño gesto número ${i}`,
    color: COLORS[i % COLORS.length],
    identificadorEnvio,
  });
}

export async function positions(eventId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    "SELECT posicion FROM mensajes WHERE evento_id = ? AND estado = 'aprobado' ORDER BY posicion",
    [eventId],
  );
  return rows.map((r) => r.posicion as number);
}

export async function eventRow(eventId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT * FROM eventos WHERE id = ?', [eventId]);
  return rows[0];
}

/** Sustituye Socket.IO por un registrador para contar las emisiones. */
export function recordEmits() {
  const emitted: { room: string | string[]; name: string; payload: unknown }[] = [];
  attachIo({
    to: (room: string | string[]) => ({
      emit: (name: string, payload: unknown) => {
        emitted.push({ room, name, payload });
        return true;
      },
    }),
  } as never);
  return {
    emitted,
    count: (name: string) => emitted.filter((e) => e.name === name).length,
    clear: () => emitted.splice(0),
  };
}
