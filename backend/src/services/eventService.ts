import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { COLOR_KEYS, DEFAULT_QUESTION, type EventState, type PostitColor } from '../config/constants.js';
import { pool, withTransaction, type Queryable } from '../db/pool.js';
import { emitPublic } from '../realtime/notifier.js';
import { AppError, conflict, notFound } from '../utils/AppError.js';
import { csvCell, randomCode } from '../utils/text.js';
import { audit } from './auditService.js';

// ───────────────────────── Tipos de filas ─────────────────────────

export interface EventRow extends RowDataPacket {
  id: number;
  nombre: string;
  descripcion: string | null;
  pregunta: string;
  codigo_acceso: string;
  capacidad: number;
  estado: EventState;
  moderacion_activa: number;
  celebracion_ejecutada_at: Date | null;
  celebracion_capacidad: number | null;
  created_at: Date;
  updated_at: Date;
}

export interface ConfigRow extends RowDataPacket {
  sonido_activo: number;
  volumen: number;
  musica_activa: number;
  duracion_animacion: number;
  duracion_mensaje: number;
  duracion_animacion_final: number;
  velocidad: 'normal' | 'rapida' | 'auto';
  max_caracteres: number;
  colores: PostitColor[] | string;
  tema_visual: string;
}

export interface MessageRow extends RowDataPacket {
  id: number;
  evento_id: number;
  nombre_participante: string;
  mensaje: string;
  color: string;
  posicion: number | null;
  identificador_envio: string;
  estado: 'pendiente' | 'aprobado' | 'rechazado' | 'eliminado';
  fecha_envio: Date;
  fecha_aprobacion: Date | null;
}

// ───────────────────────── DTOs ─────────────────────────

export function toPublicEvent(e: EventRow) {
  return {
    id: e.id,
    nombre: e.nombre,
    descripcion: e.descripcion,
    pregunta: e.pregunta,
    codigo: e.codigo_acceso,
    capacidad: e.capacidad,
    estado: e.estado,
    moderacion: !!e.moderacion_activa,
    recepcionAbierta: e.estado === 'activo',
  };
}

export function toConfig(c: ConfigRow) {
  const colores = typeof c.colores === 'string' ? (JSON.parse(c.colores) as PostitColor[]) : c.colores;
  return {
    sonidoActivo: !!c.sonido_activo,
    volumen: c.volumen,
    musicaActiva: !!c.musica_activa,
    duracionAnimacion: c.duracion_animacion,
    duracionMensaje: c.duracion_mensaje,
    duracionAnimacionFinal: c.duracion_animacion_final,
    velocidad: c.velocidad,
    maxCaracteres: c.max_caracteres,
    colores,
    temaVisual: c.tema_visual,
  };
}

export function toPublicMessage(m: MessageRow) {
  return {
    id: m.id,
    nombre: m.nombre_participante,
    mensaje: m.mensaje,
    color: m.color,
    posicion: m.posicion,
    fechaAprobacion: m.fecha_aprobacion,
  };
}

export function toAdminMessage(m: MessageRow) {
  return { ...toPublicMessage(m), estado: m.estado, fechaEnvio: m.fecha_envio };
}

export type PublicMessage = ReturnType<typeof toPublicMessage>;

// ───────────────────────── Consultas compartidas ─────────────────────────

export async function lockEvent(conn: PoolConnection, eventId: number): Promise<EventRow> {
  const [rows] = await conn.execute<EventRow[]>('SELECT * FROM eventos WHERE id = ? FOR UPDATE', [eventId]);
  if (!rows[0]) throw notFound('Evento');
  return rows[0];
}

export async function getEventRow(eventId: number, q: Queryable = pool): Promise<EventRow> {
  const [rows] = await q.execute<EventRow[]>('SELECT * FROM eventos WHERE id = ?', [eventId]);
  if (!rows[0]) throw notFound('Evento');
  return rows[0];
}

export async function getEventIdByCode(codigo: string): Promise<number> {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT id FROM eventos WHERE codigo_acceso = ?', [codigo]);
  if (!rows[0]) throw notFound('Evento');
  return rows[0].id as number;
}

/** Evento vigente para la página principal: el más reciente que esté en curso. */
export async function getCurrentEvent() {
  const [rows] = await pool.query<EventRow[]>(
    `SELECT * FROM eventos
      WHERE estado IN ('activo','pausado','completado','cerrado')
        -- La página principal es del dueño de la plataforma: no muestra eventos de clientes ni invitaciones.
        AND cliente_id IS NULL
        AND NOT EXISTS (SELECT 1 FROM invitaciones i WHERE i.evento_id = eventos.id)
      ORDER BY FIELD(estado,'activo','pausado','completado','cerrado'), updated_at DESC LIMIT 1`,
  );
  return rows[0] ? toPublicEvent(rows[0]) : null;
}

export async function getConfigRow(eventId: number, q: Queryable = pool): Promise<ConfigRow> {
  const [rows] = await q.execute<ConfigRow[]>('SELECT * FROM configuraciones_evento WHERE evento_id = ?', [eventId]);
  if (!rows[0]) throw notFound('Configuración del evento');
  return rows[0];
}

export async function getStats(eventId: number, capacidad: number, q: Queryable = pool) {
  const [rows] = await q.execute<RowDataPacket[]>(
    'SELECT estado, COUNT(*) AS total FROM mensajes WHERE evento_id = ? GROUP BY estado',
    [eventId],
  );
  const by = Object.fromEntries(rows.map((r) => [r.estado, Number(r.total)])) as Record<string, number>;
  const aprobados = by.aprobado ?? 0;
  const pendientes = by.pendiente ?? 0;
  const rechazados = by.rechazado ?? 0;
  const eliminados = by.eliminado ?? 0;
  return {
    capacidad,
    recibidos: aprobados + pendientes + rechazados + eliminados,
    aprobados,
    pendientes,
    rechazados,
    eliminados,
    disponibles: Math.max(capacidad - aprobados, 0),
    porcentaje: capacidad ? Math.min(100, Math.round((aprobados / capacidad) * 100)) : 0,
  };
}
export type EventStats = Awaited<ReturnType<typeof getStats>>;

export async function countApproved(conn: Queryable, eventId: number): Promise<number> {
  const [rows] = await conn.execute<RowDataPacket[]>(
    "SELECT COUNT(*) AS n FROM mensajes WHERE evento_id = ? AND estado = 'aprobado'",
    [eventId],
  );
  return Number(rows[0].n);
}

export async function occupiedPositions(conn: Queryable, eventId: number): Promise<Set<number>> {
  const [rows] = await conn.execute<RowDataPacket[]>(
    'SELECT posicion FROM mensajes WHERE evento_id = ? AND posicion IS NOT NULL',
    [eventId],
  );
  return new Set(rows.map((r) => r.posicion as number));
}

export function firstFree(occupied: Set<number>, capacidad: number): number {
  for (let i = 0; i < capacidad; i++) if (!occupied.has(i)) return i;
  return -1;
}

/**
 * Se llama dentro de la transacción, con el evento bloqueado.
 * Marca el evento como completado y decide si corresponde lanzar la celebración:
 * solo una vez por cada capacidad alcanzada (evita repeticiones involuntarias).
 */
export async function evaluateCompletion(conn: PoolConnection, ev: EventRow, aprobados: number): Promise<boolean> {
  if (aprobados < ev.capacidad) {
    if (ev.estado === 'completado') {
      await conn.execute("UPDATE eventos SET estado = 'activo' WHERE id = ?", [ev.id]);
    }
    return false;
  }
  const celebrate = ev.celebracion_capacidad !== ev.capacidad;
  await conn.execute(
    `UPDATE eventos
        SET estado = IF(estado IN ('activo','pausado','cerrado'), 'completado', estado),
            celebracion_ejecutada_at = IF(?, UTC_TIMESTAMP(3), celebracion_ejecutada_at),
            celebracion_capacidad    = IF(?, capacidad, celebracion_capacidad)
      WHERE id = ?`,
    [celebrate, celebrate, ev.id],
  );
  return celebrate;
}

// ───────────────────────── Estado público ─────────────────────────

/** Datos con los que el muro y la pantalla grande se visten como la invitación. */
async function getWallBrand(eventId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT slug, tipo, publicada, contenido FROM invitaciones WHERE evento_id = ?',
    [eventId],
  );
  const r = rows[0];
  if (!r) return null;
  const c = typeof r.contenido === 'string' ? JSON.parse(r.contenido) : r.contenido;
  return {
    slug: r.slug as string,
    publicada: !!r.publicada,
    tema: c.tema as string,
    titulo: c.titulo as string,
    encabezado: c.encabezado as string,
    tipo: r.tipo as string,
    fecha: (c.fecha ?? '') as string,
  };
}

export async function getPublicState(eventId: number) {
  const ev = await getEventRow(eventId);
  const [config, stats, [msgs], invitacion] = await Promise.all([
    getConfigRow(eventId),
    getStats(eventId, ev.capacidad),
    pool.execute<MessageRow[]>(
      "SELECT * FROM mensajes WHERE evento_id = ? AND estado = 'aprobado' ORDER BY posicion",
      [eventId],
    ),
    getWallBrand(eventId),
  ]);
  return {
    invitacion,
    event: toPublicEvent(ev),
    config: toConfig(config),
    messages: msgs.map(toPublicMessage),
    stats,
    celebracion: {
      ejecutada: ev.celebracion_capacidad === ev.capacidad && ev.celebracion_ejecutada_at !== null,
      fecha: ev.celebracion_ejecutada_at,
    },
    serverTime: new Date().toISOString(),
  };
}
export type PublicState = Awaited<ReturnType<typeof getPublicState>>;

export async function broadcastState(eventId: number) {
  emitPublic(eventId, 'event:state', await getPublicState(eventId));
}

// ───────────────────────── Administración ─────────────────────────

export interface EventInput {
  nombre: string;
  descripcion?: string | null;
  pregunta?: string;
  codigo?: string;
  capacidad: number;
  moderacion?: boolean;
}

/** Respeta el número de eventos contratado. Bloquea al cliente para que no se exceda con envíos simultáneos. */
async function assertQuota(conn: PoolConnection, clienteId: number) {
  const [clients] = await conn.execute<RowDataPacket[]>('SELECT max_eventos FROM clientes WHERE id = ? FOR UPDATE', [clienteId]);
  if (!clients[0]) throw notFound('Cliente');
  const [rows] = await conn.execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM eventos WHERE cliente_id = ? FOR UPDATE', [clienteId]);
  if (Number(rows[0].n) >= clients[0].max_eventos) {
    throw conflict('EVENT_LIMIT', `Tu plan permite ${clients[0].max_eventos} evento(s). Comunícate con el proveedor para ampliarlo.`);
  }
}

export async function createEvent(input: EventInput, userId: number, clienteId: number | null = null) {
  const codigo = input.codigo?.toUpperCase() ?? randomCode(6);
  const eventId = await withTransaction(async (conn) => {
    if (clienteId !== null) await assertQuota(conn, clienteId);
    try {
      const [res] = await conn.execute<ResultSetHeader>(
        `INSERT INTO eventos (nombre, descripcion, pregunta, codigo_acceso, capacidad, moderacion_activa, created_by, cliente_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.nombre,
          input.descripcion ?? null,
          input.pregunta || DEFAULT_QUESTION,
          codigo,
          input.capacidad,
          input.moderacion === false ? 0 : 1,
          userId,
          clienteId,
        ],
      );
      await conn.execute('INSERT INTO configuraciones_evento (evento_id, colores) VALUES (?, ?)', [
        res.insertId,
        JSON.stringify(COLOR_KEYS),
      ]);
      return res.insertId;
    } catch (err) {
      if ((err as { code?: string }).code === 'ER_DUP_ENTRY') {
        throw conflict('CODE_TAKEN', 'Ya existe un evento con ese código de acceso');
      }
      throw err;
    }
  });
  await audit(userId, eventId, 'evento_creado', { nombre: input.nombre, codigo, capacidad: input.capacidad });
  return getEventDetail(eventId);
}

export async function listEvents(clienteId: number | null = null) {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT e.*, i.slug, i.tipo, c.nombre AS cliente,
            SUM(m.estado = 'aprobado')  AS aprobados,
            SUM(m.estado = 'pendiente') AS pendientes,
            COUNT(m.id)                 AS recibidos
       FROM eventos e
       LEFT JOIN mensajes m ON m.evento_id = e.id
       LEFT JOIN invitaciones i ON i.evento_id = e.id
       LEFT JOIN clientes c ON c.id = e.cliente_id
      ${clienteId === null ? '' : 'WHERE e.cliente_id = ?'}
      GROUP BY e.id, i.slug, i.tipo, c.nombre ORDER BY e.created_at DESC, e.id DESC`,
    clienteId === null ? [] : [clienteId],
  );
  return rows.map((r) => ({
    ...toPublicEvent(r as EventRow),
    slug: r.slug as string | null,
    tipo: r.tipo as string | null,
    cliente: r.cliente as string | null,
    aprobados: Number(r.aprobados ?? 0),
    pendientes: Number(r.pendientes ?? 0),
    recibidos: Number(r.recibidos ?? 0),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export async function getEventDetail(eventId: number) {
  const ev = await getEventRow(eventId);
  const [config, stats, invitacion] = await Promise.all([
    getConfigRow(eventId),
    getStats(eventId, ev.capacidad),
    getWallBrand(eventId),
  ]);
  return {
    invitacion,
    event: { ...toPublicEvent(ev), createdAt: ev.created_at, updatedAt: ev.updated_at },
    config: toConfig(config),
    stats,
    celebracion: { capacidad: ev.celebracion_capacidad, fecha: ev.celebracion_ejecutada_at },
  };
}

export async function updateEvent(
  eventId: number,
  patch: Partial<Pick<EventInput, 'nombre' | 'descripcion' | 'pregunta' | 'moderacion' | 'codigo'>>,
  userId: number,
) {
  const sets: string[] = [];
  const values: unknown[] = [];
  if (patch.nombre !== undefined) sets.push('nombre = ?'), values.push(patch.nombre);
  if (patch.descripcion !== undefined) sets.push('descripcion = ?'), values.push(patch.descripcion);
  if (patch.pregunta !== undefined) sets.push('pregunta = ?'), values.push(patch.pregunta);
  if (patch.moderacion !== undefined) sets.push('moderacion_activa = ?'), values.push(patch.moderacion ? 1 : 0);
  if (patch.codigo !== undefined) sets.push('codigo_acceso = ?'), values.push(patch.codigo.toUpperCase());
  if (sets.length) {
    try {
      const [res] = await pool.execute<ResultSetHeader>(`UPDATE eventos SET ${sets.join(', ')} WHERE id = ?`, [
        ...values,
        eventId,
      ] as never[]);
      if (!res.affectedRows) throw notFound('Evento');
    } catch (err) {
      if ((err as { code?: string }).code === 'ER_DUP_ENTRY') {
        throw conflict('CODE_TAKEN', 'Ya existe un evento con ese código de acceso');
      }
      throw err;
    }
    await audit(userId, eventId, 'evento_editado', patch as Record<string, unknown>);
    await broadcastState(eventId);
  }
  return getEventDetail(eventId);
}

export interface ConfigInput {
  sonidoActivo?: boolean;
  volumen?: number;
  musicaActiva?: boolean;
  duracionAnimacion?: number;
  duracionMensaje?: number;
  duracionAnimacionFinal?: number;
  velocidad?: 'normal' | 'rapida' | 'auto';
  maxCaracteres?: number;
  colores?: PostitColor[];
  temaVisual?: string;
}

const CONFIG_COLUMNS: Record<keyof ConfigInput, string> = {
  sonidoActivo: 'sonido_activo',
  volumen: 'volumen',
  musicaActiva: 'musica_activa',
  duracionAnimacion: 'duracion_animacion',
  duracionMensaje: 'duracion_mensaje',
  duracionAnimacionFinal: 'duracion_animacion_final',
  velocidad: 'velocidad',
  maxCaracteres: 'max_caracteres',
  colores: 'colores',
  temaVisual: 'tema_visual',
};

export async function updateConfig(eventId: number, patch: ConfigInput, userId: number) {
  await getEventRow(eventId);
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [key, column] of Object.entries(CONFIG_COLUMNS) as [keyof ConfigInput, string][]) {
    const v = patch[key];
    if (v === undefined) continue;
    sets.push(`${column} = ?`);
    values.push(key === 'colores' ? JSON.stringify(v) : typeof v === 'boolean' ? (v ? 1 : 0) : v);
  }
  if (sets.length) {
    await pool.execute(`UPDATE configuraciones_evento SET ${sets.join(', ')} WHERE evento_id = ?`, [
      ...values,
      eventId,
    ] as never[]);
    await audit(userId, eventId, 'configuracion_editada', patch as Record<string, unknown>);
    await broadcastState(eventId);
  }
  return getEventDetail(eventId);
}

/**
 * Cambia la capacidad del corazón, incluso con la actividad en curso.
 * - No permite bajar de la cantidad de mensajes aprobados.
 * - Los mensajes cuya posición queda fuera del nuevo rango se reubican en huecos libres:
 *   ningún mensaje se pierde y las posiciones siguen siendo únicas.
 * - Si la nueva capacidad coincide con los aprobados, dispara la secuencia final (una vez).
 */
export async function changeCapacity(eventId: number, capacidad: number, userId: number) {
  const result = await withTransaction(async (conn) => {
    const ev = await lockEvent(conn, eventId);
    const aprobados = await countApproved(conn, eventId);
    if (capacidad < aprobados) {
      throw conflict(
        'CAPACITY_BELOW_APPROVED',
        `La capacidad no puede ser menor que los ${aprobados} mensajes aprobados`,
        { aprobados },
      );
    }
    const anterior = ev.capacidad;
    const moves: { id: number; from: number; to: number }[] = [];

    if (capacidad < anterior) {
      const [outside] = await conn.execute<MessageRow[]>(
        'SELECT id, posicion FROM mensajes WHERE evento_id = ? AND posicion >= ? ORDER BY posicion',
        [eventId, capacidad],
      );
      if (outside.length) {
        const occupied = await occupiedPositions(conn, eventId);
        for (const m of outside) {
          const to = firstFree(occupied, capacidad);
          if (to < 0) throw new AppError(500, 'NO_FREE_SLOT', 'No hay espacios libres para reubicar');
          occupied.delete(m.posicion!);
          occupied.add(to);
          await conn.execute('UPDATE mensajes SET posicion = ? WHERE id = ?', [to, m.id]);
          moves.push({ id: m.id, from: m.posicion!, to });
        }
      }
    }

    await conn.execute('UPDATE eventos SET capacidad = ? WHERE id = ?', [capacidad, eventId]);
    const celebrate = await evaluateCompletion(conn, { ...ev, capacidad } as EventRow, aprobados);
    return { anterior, moves, celebrate };
  });

  await audit(userId, eventId, 'capacidad_modificada', {
    anterior: result.anterior,
    nueva: capacidad,
    reubicados: result.moves.length,
  });

  const state = await getPublicState(eventId);
  emitPublic(eventId, 'event:capacity-updated', { anterior: result.anterior, capacidad, moves: result.moves });
  emitPublic(eventId, 'heart:updated', state);
  if (result.celebrate) announceCompletion(eventId, state, false);
  return { ...result, state };
}

/** Emite la secuencia de corazón completo. */
export function announceCompletion(eventId: number, state: PublicState, replay: boolean) {
  if (!replay) {
    emitPublic(eventId, 'heart:completed', { stats: state.stats });
    emitPublic(eventId, 'event:completed', { stats: state.stats });
  }
  emitPublic(eventId, 'celebration:start', { replay, duracion: state.config.duracionAnimacionFinal });
}

export type StatusAction = 'open' | 'close' | 'pause' | 'resume' | 'finish';

const TRANSITIONS: Record<StatusAction, { from: EventState[]; to: EventState }> = {
  open: { from: ['borrador', 'cerrado', 'pausado', 'finalizado'], to: 'activo' },
  close: { from: ['activo', 'pausado', 'borrador'], to: 'cerrado' },
  pause: { from: ['activo'], to: 'pausado' },
  resume: { from: ['pausado'], to: 'activo' },
  finish: { from: ['borrador', 'activo', 'pausado', 'cerrado', 'completado'], to: 'finalizado' },
};

export async function changeStatus(eventId: number, action: StatusAction, userId: number) {
  const { from, to } = await withTransaction(async (conn) => {
    const ev = await lockEvent(conn, eventId);
    const t = TRANSITIONS[action];
    if (!t.from.includes(ev.estado)) {
      throw conflict('INVALID_TRANSITION', `No se puede aplicar "${action}" a un evento en estado "${ev.estado}"`);
    }
    let target = t.to;
    // Si el corazón ya está lleno, abrir o reanudar lo deja como completado.
    if (target === 'activo' && (await countApproved(conn, eventId)) >= ev.capacidad) target = 'completado';
    await conn.execute('UPDATE eventos SET estado = ? WHERE id = ?', [target, eventId]);
    return { from: ev.estado, to: target };
  });
  await audit(userId, eventId, `evento_${action}`, { de: from, a: to });
  if (action === 'pause') emitPublic(eventId, 'event:paused', { estado: to });
  if (action === 'resume') emitPublic(eventId, 'event:resumed', { estado: to });
  await broadcastState(eventId);
  return getEventDetail(eventId);
}

export async function replayCelebration(eventId: number, userId: number) {
  const state = await getPublicState(eventId);
  await audit(userId, eventId, 'celebracion_reproducida', {});
  announceCompletion(eventId, state, true);
  return { ok: true };
}

export async function resetCelebration(eventId: number, userId: number) {
  await getEventRow(eventId);
  await audit(userId, eventId, 'celebracion_reiniciada', {});
  emitPublic(eventId, 'celebration:reset', {});
  return { ok: true };
}

export async function exportMessagesCsv(eventId: number): Promise<{ filename: string; content: string }> {
  const ev = await getEventRow(eventId);
  const [rows] = await pool.execute<MessageRow[]>(
    `SELECT * FROM mensajes WHERE evento_id = ?
      ORDER BY (posicion IS NULL), posicion, fecha_envio`,
    [eventId],
  );
  const header = ['Posición', 'Nombre', 'Mensaje', 'Color', 'Estado', 'Fecha de envío (UTC)', 'Fecha de aprobación (UTC)'];
  const lines = rows.map((m) =>
    [
      m.posicion === null ? '' : m.posicion + 1,
      m.nombre_participante,
      m.mensaje,
      m.color,
      m.estado,
      m.fecha_envio?.toISOString(),
      m.fecha_aprobacion?.toISOString() ?? '',
    ]
      .map(csvCell)
      .join(';'),
  );
  // BOM + separador ";" para que Excel en español lo abra correctamente.
  const content = '﻿' + [header.map(csvCell).join(';'), ...lines].join('\r\n');
  const filename = `mensajes-${ev.codigo_acceso}-${new Date().toISOString().slice(0, 10)}.csv`;
  return { filename, content };
}
