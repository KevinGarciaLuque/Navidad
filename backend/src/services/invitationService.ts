import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { TYPE_DEFAULTS, type EventType } from '../config/eventTypes.js';
import { pool } from '../db/pool.js';
import { AppError, badRequest, conflict, notFound } from '../utils/AppError.js';
import { randomCode } from '../utils/text.js';
import { invitationContent, type InvitationContent } from '../validators/invitationSchemas.js';
import { audit } from './auditService.js';
import { broadcastState, createEvent, getEventRow } from './eventService.js';
import { pruneFiles } from './fileService.js';
import { CLIENT_ACTIVE_SQL } from './tenantService.js';

interface InvitationRow extends RowDataPacket {
  evento_id: number;
  slug: string;
  tipo: EventType;
  publicada: number;
  contenido: InvitationContent | string;
}

function toInvitation(r: InvitationRow) {
  return {
    eventoId: r.evento_id,
    slug: r.slug,
    tipo: r.tipo,
    publicada: !!r.publicada,
    contenido: (typeof r.contenido === 'string' ? JSON.parse(r.contenido) : r.contenido) as InvitationContent,
  };
}

export function slugify(text: string): string {
  const base = text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' y ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
    .replace(/-+$/, '');
  return base.length >= 3 ? base : `evento-${randomCode(5).toLowerCase()}`;
}

async function slugTaken(slug: string): Promise<boolean> {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT 1 FROM invitaciones WHERE slug = ?', [slug]);
  return !!rows[0];
}

function defaultContent(tipo: EventType, titulo: string, fecha: string): InvitationContent {
  const d = TYPE_DEFAULTS[tipo];
  return invitationContent.parse({
    tema: d.tema,
    titulo,
    encabezado: d.encabezado,
    frase: d.frase,
    mensaje: d.mensaje,
    fecha,
    vestimenta: d.vestimenta,
    musica: 'ambiente',
    // Solo se encienden los módulos que ya tienen algo que mostrar.
    modulos: {
      sobre: true,
      cuentaRegresiva: !!fecha,
      detalles: true,
      musica: true,
      confirmacion: true,
      muro: true,
    },
  });
}

/** Crea el evento (con su muro de deseos ya abierto) y su invitación en borrador. */
export async function createInvitation(
  input: { tipo: EventType; titulo: string; fecha: string; slug?: string },
  userId: number,
  clienteId: number | null,
) {
  let slug = input.slug;
  if (slug) {
    if (await slugTaken(slug)) throw conflict('SLUG_TAKEN', 'Ese enlace ya está en uso. Elige otro.');
  } else {
    const base = slugify(input.titulo);
    slug = base;
    while (await slugTaken(slug)) slug = `${base}-${randomCode(4).toLowerCase()}`;
  }

  const d = TYPE_DEFAULTS[input.tipo];
  const detail = await createEvent(
    { nombre: `${d.encabezado} · ${input.titulo}`, pregunta: d.pregunta, capacidad: 100, moderacion: true },
    userId,
    clienteId,
  );
  const eventId = detail.event.id;
  try {
    await pool.execute<ResultSetHeader>('INSERT INTO invitaciones (evento_id, slug, tipo, contenido) VALUES (?, ?, ?, ?)', [
      eventId,
      slug,
      input.tipo,
      JSON.stringify(defaultContent(input.tipo, input.titulo, input.fecha)),
    ]);
  } catch (err) {
    await pool.execute('DELETE FROM eventos WHERE id = ?', [eventId]);
    if ((err as { code?: string }).code === 'ER_DUP_ENTRY') throw conflict('SLUG_TAKEN', 'Ese enlace ya está en uso. Elige otro.');
    throw err;
  }
  await pool.execute("UPDATE eventos SET estado = 'activo' WHERE id = ?", [eventId]);
  await pool.execute('UPDATE configuraciones_evento SET max_caracteres = 160 WHERE evento_id = ?', [eventId]);
  await audit(userId, eventId, 'invitacion_creada', { tipo: input.tipo, slug });
  return { eventId, slug };
}

export async function getInvitation(eventId: number) {
  const [rows] = await pool.execute<InvitationRow[]>('SELECT * FROM invitaciones WHERE evento_id = ?', [eventId]);
  return rows[0] ? toInvitation(rows[0]) : null;
}

function referencedFiles(c: InvitationContent): string[] {
  return [c.portada, c.musica === 'ambiente' ? '' : c.musica, ...c.galeria].filter(Boolean);
}

export async function saveInvitation(
  eventId: number,
  input: { tipo: EventType; slug: string; publicada: boolean; contenido: InvitationContent },
  userId: number,
) {
  await getEventRow(eventId);
  if (!(await getInvitation(eventId))) throw notFound('Invitación');

  // Solo puede usar archivos subidos a este mismo evento.
  const files = [...new Set(referencedFiles(input.contenido))];
  if (files.length) {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM archivos WHERE evento_id = ? AND id IN (?)', [
      eventId,
      files,
    ]);
    if (Number(rows[0].n) !== files.length) throw badRequest('Una de las fotos o canciones ya no existe. Vuelve a subirla.');
  }

  try {
    await pool.execute('UPDATE invitaciones SET tipo = ?, slug = ?, publicada = ?, contenido = ? WHERE evento_id = ?', [
      input.tipo,
      input.slug,
      input.publicada ? 1 : 0,
      JSON.stringify(input.contenido),
      eventId,
    ]);
  } catch (err) {
    if ((err as { code?: string }).code === 'ER_DUP_ENTRY') throw conflict('SLUG_TAKEN', 'Ese enlace ya está en uso. Elige otro.');
    throw err;
  }
  await pruneFiles(eventId, files);
  await audit(userId, eventId, 'invitacion_guardada', { slug: input.slug, publicada: input.publicada });
  await broadcastState(eventId);
  return (await getInvitation(eventId))!;
}

/** Invitación visible para los invitados: publicada y de un cliente al día. */
async function findPublished(slug: string) {
  const [rows] = await pool.execute<(InvitationRow & { codigo_acceso: string; pregunta: string })[]>(
    `SELECT i.*, e.codigo_acceso, e.pregunta
       FROM invitaciones i
       JOIN eventos e ON e.id = i.evento_id
       LEFT JOIN clientes c ON c.id = e.cliente_id
      WHERE i.slug = ? AND i.publicada = 1 AND (e.cliente_id IS NULL OR ${CLIENT_ACTIVE_SQL})`,
    [slug],
  );
  if (!rows[0]) throw notFound('Invitación');
  return rows[0];
}

export async function getPublicInvitation(slug: string) {
  const row = await findPublished(slug);
  const { eventoId: _eventoId, publicada: _publicada, ...invitation } = toInvitation(row);
  return { ...invitation, codigo: row.codigo_acceso, pregunta: row.pregunta };
}

// ───────────────────────── Confirmaciones de asistencia ─────────────────────────

export interface RsvpInput {
  nombre: string;
  asistira: boolean;
  acompanantes: number;
  nota: string;
  identificadorEnvio: string;
}

const MAX_GUESTS = 2000;

export async function confirmAttendance(slug: string, input: RsvpInput) {
  const row = await findPublished(slug);
  const { contenido, eventoId } = toInvitation(row);
  if (!contenido.modulos.confirmacion) throw conflict('RSVP_DISABLED', 'Esta invitación no recibe confirmaciones');

  const limit = contenido.confirmacion.fechaLimite;
  // La fecha límite incluye todo ese día en cualquier zona horaria de América (UTC-12).
  if (limit && Date.now() > Date.parse(`${limit}T23:59:59-12:00`)) {
    throw conflict('RSVP_CLOSED', 'El plazo para confirmar ya terminó');
  }
  if (input.asistira && input.acompanantes > contenido.confirmacion.maxAcompanantes) {
    throw badRequest(`Puedes llevar como máximo ${contenido.confirmacion.maxAcompanantes} acompañantes`);
  }
  const [[count]] = await pool.execute<RowDataPacket[]>('SELECT COUNT(*) AS n FROM confirmaciones WHERE evento_id = ?', [eventoId]);
  if (Number(count.n) >= MAX_GUESTS) throw new AppError(409, 'RSVP_FULL', 'No se pueden recibir más confirmaciones');

  await pool.execute(
    `INSERT INTO confirmaciones (evento_id, nombre, asistira, acompanantes, nota, identificador_envio)
     VALUES (?, ?, ?, ?, ?, ?) AS nueva
     ON DUPLICATE KEY UPDATE nombre = nueva.nombre, asistira = nueva.asistira,
       acompanantes = nueva.acompanantes, nota = nueva.nota`,
    [eventoId, input.nombre, input.asistira ? 1 : 0, input.asistira ? input.acompanantes : 0, input.nota || null, input.identificadorEnvio],
  );
  return { ok: true };
}

export async function listGuests(eventId: number) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT * FROM confirmaciones WHERE evento_id = ? ORDER BY created_at DESC, id DESC',
    [eventId],
  );
  const guests = rows.map((r) => ({
    id: r.id as number,
    nombre: r.nombre as string,
    asistira: !!r.asistira,
    acompanantes: r.acompanantes as number,
    nota: (r.nota as string | null) ?? '',
    fecha: r.updated_at as Date,
  }));
  const going = guests.filter((g) => g.asistira);
  return {
    guests,
    resumen: {
      confirmados: going.length,
      personas: going.reduce((sum, g) => sum + 1 + g.acompanantes, 0),
      noAsisten: guests.length - going.length,
    },
  };
}

export async function removeGuest(eventId: number, guestId: number, userId: number) {
  const [res] = await pool.execute<ResultSetHeader>('DELETE FROM confirmaciones WHERE id = ? AND evento_id = ?', [guestId, eventId]);
  if (!res.affectedRows) throw notFound('Confirmación');
  await audit(userId, eventId, 'confirmacion_eliminada', { confirmacionId: guestId });
  return { ok: true };
}
