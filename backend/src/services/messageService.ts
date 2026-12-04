import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { PostitColor } from '../config/constants.js';
import { pool, withTransaction } from '../db/pool.js';
import { emitAdmin, emitPublic } from '../realtime/notifier.js';
import { AppError, badRequest, conflict, notFound } from '../utils/AppError.js';
import { visibleLength } from '../utils/text.js';
import { audit } from './auditService.js';
import {
  announceCompletion,
  countApproved,
  evaluateCompletion,
  firstFree,
  getConfigRow,
  getPublicState,
  getStats,
  lockEvent,
  occupiedPositions,
  toAdminMessage,
  toConfig,
  toPublicMessage,
  type MessageRow,
} from './eventService.js';

export interface SubmitInput {
  nombre: string;
  mensaje: string;
  color: PostitColor;
  identificadorEnvio: string;
}

const STATE_ERRORS: Record<string, [string, string]> = {
  borrador: ['EVENT_NOT_OPEN', 'La actividad aún no ha comenzado. Espera la indicación del equipo de TIC.'],
  pausado: ['EVENT_PAUSED', 'La actividad está en pausa por un momento. Intenta de nuevo en unos segundos.'],
  cerrado: ['EVENT_CLOSED', 'La recepción de mensajes está cerrada.'],
  completado: ['EVENT_FULL', '¡El corazón ya está completo! Gracias por tu intención de participar.'],
  finalizado: ['EVENT_FINISHED', 'Esta actividad ya finalizó.'],
};

async function findBySubmissionId(eventId: number, identificador: string) {
  const [rows] = await pool.execute<MessageRow[]>(
    'SELECT * FROM mensajes WHERE evento_id = ? AND identificador_envio = ?',
    [eventId, identificador],
  );
  return rows[0];
}

/**
 * Recibe un Post-it. Todo ocurre en una transacción con el evento bloqueado (FOR UPDATE),
 * de modo que los envíos simultáneos se serializan y nunca comparten posición.
 * El aviso en tiempo real se emite solo después del COMMIT.
 */
export async function submitMessage(codigo: string, input: SubmitInput) {
  const [idRows] = await pool.execute<RowDataPacket[]>('SELECT id FROM eventos WHERE codigo_acceso = ?', [codigo]);
  if (!idRows[0]) throw notFound('Evento');
  const eventId = idRows[0].id as number;

  const outcome = await withTransaction(async (conn) => {
    const ev = await lockEvent(conn, eventId);

    // Reintento del mismo envío (doble clic, red inestable): se devuelve el original.
    const [dup] = await conn.execute<MessageRow[]>(
      'SELECT * FROM mensajes WHERE evento_id = ? AND identificador_envio = ?',
      [eventId, input.identificadorEnvio],
    );
    if (dup[0]) return { message: dup[0], duplicate: true, celebrate: false };

    if (ev.estado !== 'activo') {
      const [code, msg] = STATE_ERRORS[ev.estado] ?? ['EVENT_CLOSED', 'La recepción de mensajes está cerrada.'];
      throw conflict(code, msg);
    }

    const config = toConfig(await getConfigRow(eventId, conn));
    if (!config.colores.includes(input.color)) throw badRequest('El color seleccionado no está disponible');
    if (visibleLength(input.mensaje) > config.maxCaracteres) {
      throw badRequest(`El mensaje no puede superar ${config.maxCaracteres} caracteres`);
    }

    const stats = await getStats(eventId, ev.capacidad, conn);
    if (stats.aprobados + stats.pendientes >= ev.capacidad) {
      throw conflict('EVENT_FULL', '¡El corazón ya está completo! Gracias por tu intención de participar.');
    }

    let posicion: number | null = null;
    let estado: MessageRow['estado'] = 'pendiente';
    if (!ev.moderacion_activa) {
      posicion = firstFree(await occupiedPositions(conn, eventId), ev.capacidad);
      estado = 'aprobado';
    }

    const [res] = await conn.execute<ResultSetHeader>(
      `INSERT INTO mensajes (evento_id, nombre_participante, mensaje, color, posicion, identificador_envio, estado, fecha_aprobacion)
       VALUES (?, ?, ?, ?, ?, ?, ?, IF(? = 'aprobado', UTC_TIMESTAMP(3), NULL))`,
      [eventId, input.nombre, input.mensaje, input.color, posicion, input.identificadorEnvio, estado, estado],
    );
    const [rows] = await conn.execute<MessageRow[]>('SELECT * FROM mensajes WHERE id = ?', [res.insertId]);
    const celebrate = estado === 'aprobado' ? await evaluateCompletion(conn, ev, stats.aprobados + 1) : false;
    return { message: rows[0], duplicate: false, celebrate };
  });

  if (!outcome.duplicate) await notifyNewMessage(eventId, outcome.message, outcome.celebrate);

  return {
    duplicate: outcome.duplicate,
    estado: outcome.message.estado,
    message: toPublicMessage(outcome.message),
  };
}

async function notifyNewMessage(eventId: number, message: MessageRow, celebrate: boolean) {
  const state = await getPublicState(eventId);
  emitAdmin(eventId, 'message:received', { message: toAdminMessage(message), stats: state.stats });
  if (message.estado === 'aprobado') {
    emitPublic(eventId, 'message:approved', { message: toPublicMessage(message), stats: state.stats });
    if (celebrate) announceCompletion(eventId, state, false);
  }
}

async function eventIdOfMessage(messageId: number): Promise<number> {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT evento_id FROM mensajes WHERE id = ?', [messageId]);
  if (!rows[0]) throw notFound('Mensaje');
  return rows[0].evento_id as number;
}

/** Aprueba un mensaje pendiente (o previamente rechazado) y le asigna un espacio del corazón. */
export async function approveMessage(messageId: number, userId: number) {
  const eventId = await eventIdOfMessage(messageId);
  const { message, celebrate } = await withTransaction(async (conn) => {
    const ev = await lockEvent(conn, eventId);
    const [rows] = await conn.execute<MessageRow[]>('SELECT * FROM mensajes WHERE id = ? FOR UPDATE', [messageId]);
    const msg = rows[0];
    if (!msg) throw notFound('Mensaje');
    if (msg.estado === 'aprobado') throw conflict('ALREADY_APPROVED', 'El mensaje ya está aprobado');
    if (msg.estado === 'eliminado') throw conflict('MESSAGE_REMOVED', 'El mensaje fue eliminado');
    if (ev.estado === 'finalizado') throw conflict('EVENT_FINISHED', 'El evento ya finalizó');

    const aprobados = await countApproved(conn, eventId);
    if (aprobados >= ev.capacidad) {
      throw conflict('EVENT_FULL', 'El corazón está completo. Aumenta la capacidad para aprobar más mensajes.');
    }
    const posicion = firstFree(await occupiedPositions(conn, eventId), ev.capacidad);
    if (posicion < 0) throw new AppError(500, 'NO_FREE_SLOT', 'No hay espacios libres');
    await conn.execute(
      "UPDATE mensajes SET estado = 'aprobado', posicion = ?, fecha_aprobacion = UTC_TIMESTAMP(3) WHERE id = ?",
      [posicion, messageId],
    );
    const celebrate = await evaluateCompletion(conn, ev, aprobados + 1);
    const [updated] = await conn.execute<MessageRow[]>('SELECT * FROM mensajes WHERE id = ?', [messageId]);
    return { message: updated[0], celebrate };
  });

  await audit(userId, eventId, 'mensaje_aprobado', { mensajeId: messageId, posicion: message.posicion });
  const state = await getPublicState(eventId);
  emitPublic(eventId, 'message:approved', { message: toPublicMessage(message), stats: state.stats });
  if (celebrate) announceCompletion(eventId, state, false);
  return toAdminMessage(message);
}

/** Rechaza un mensaje pendiente: nunca llega a la pantalla. */
export async function rejectMessage(messageId: number, userId: number) {
  const eventId = await eventIdOfMessage(messageId);
  const message = await withTransaction(async (conn) => {
    await lockEvent(conn, eventId);
    const [rows] = await conn.execute<MessageRow[]>('SELECT * FROM mensajes WHERE id = ? FOR UPDATE', [messageId]);
    if (rows[0].estado !== 'pendiente') {
      throw conflict('NOT_PENDING', 'Solo se pueden rechazar mensajes pendientes. Para retirar uno aprobado, elimínalo.');
    }
    await conn.execute("UPDATE mensajes SET estado = 'rechazado' WHERE id = ?", [messageId]);
    return { ...rows[0], estado: 'rechazado' } as MessageRow;
  });
  await audit(userId, eventId, 'mensaje_rechazado', { mensajeId: messageId });
  const ev = await getPublicState(eventId);
  emitAdmin(eventId, 'message:rejected', { message: toAdminMessage(message), stats: ev.stats });
  return toAdminMessage(message);
}

/**
 * Retira un mensaje inapropiado. Se conserva en la base de datos (estado "eliminado")
 * para la bitácora, pero libera su espacio en el corazón.
 */
export async function removeMessage(messageId: number, userId: number) {
  const eventId = await eventIdOfMessage(messageId);
  const { message, posicionAnterior } = await withTransaction(async (conn) => {
    const ev = await lockEvent(conn, eventId);
    const [rows] = await conn.execute<MessageRow[]>('SELECT * FROM mensajes WHERE id = ? FOR UPDATE', [messageId]);
    const msg = rows[0];
    if (msg.estado === 'eliminado') throw conflict('ALREADY_REMOVED', 'El mensaje ya fue eliminado');
    await conn.execute("UPDATE mensajes SET estado = 'eliminado', posicion = NULL WHERE id = ?", [messageId]);
    if (msg.estado === 'aprobado') await evaluateCompletion(conn, ev, (await countApproved(conn, eventId)));
    return { message: { ...msg, estado: 'eliminado', posicion: null } as MessageRow, posicionAnterior: msg.posicion };
  });
  await audit(userId, eventId, 'mensaje_eliminado', { mensajeId: messageId, posicionAnterior });
  const state = await getPublicState(eventId);
  emitPublic(eventId, 'message:removed', { id: messageId, posicion: posicionAnterior, stats: state.stats });
  if (posicionAnterior !== null) emitPublic(eventId, 'heart:updated', state);
  return toAdminMessage(message);
}

export async function listMessages(eventId: number, estado?: MessageRow['estado']) {
  const [rows] = await pool.execute<MessageRow[]>(
    `SELECT * FROM mensajes WHERE evento_id = ? ${estado ? 'AND estado = ?' : ''}
      ORDER BY FIELD(estado, 'pendiente', 'aprobado', 'rechazado', 'eliminado'), fecha_envio DESC`,
    estado ? [eventId, estado] : [eventId],
  );
  return rows.map(toAdminMessage);
}

export { findBySubmissionId };
