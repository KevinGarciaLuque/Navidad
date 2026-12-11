import { randomUUID } from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/pool.js';
import { AppError, badRequest, conflict, notFound } from '../utils/AppError.js';
import type { ProductInput, ReservationInput, RESERVATION_STATES } from '../validators/rentalSchemas.js';
import { audit } from './auditService.js';
import { sniff } from './fileService.js';

export interface Product extends ProductInput {
  id: number;
}

export interface ReservationItem {
  productoId: number;
  nombre: string;
  opcion: string;
  cantidad: number;
  /** Precio por unidad; null = a cotizar. */
  precio: number | null;
  incluye: string[];
}

export type ReservationState = (typeof RESERVATION_STATES)[number];

const json = <T>(v: unknown): T => (typeof v === 'string' ? JSON.parse(v) : v) as T;

const toProduct = (r: RowDataPacket): Product => ({
  id: r.id,
  categoria: r.categoria,
  nombre: r.nombre,
  descripcion: r.descripcion,
  incluye: json(r.incluye),
  precio: r.precio,
  unidad: r.unidad,
  opciones: json(r.opciones),
  componentes: json(r.componentes),
  foto: r.foto,
  porCantidad: !!r.por_cantidad,
  activo: !!r.activo,
  orden: r.orden,
});

export async function listProducts(): Promise<Product[]> {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM productos ORDER BY categoria, orden, id');
  return rows.map(toProduct);
}

/** Precio de un producto según la opción elegida. null = a cotizar. */
function unitPrice(p: Product, opcion: string): number | null {
  if (!p.opciones.length) return p.precio;
  return p.opciones.find((o) => o.nombre === opcion)?.precio ?? null;
}

/** "2 × Sillas", "Pista de vinil blanco (5 × 5 m)". */
function describe(p: Product, opcion: string, cantidad: number) {
  return `${cantidad > 1 ? `${cantidad} × ` : ''}${p.nombre}${opcion ? ` (${opcion})` : ''}`;
}

/**
 * Producto listo para mostrarse al público. En un combo se calcula cuánto costaría
 * por separado; si no tiene precio propio, ese es su precio.
 */
function resolve(p: Product, byId: Map<number, Product>) {
  if (p.categoria !== 'combo') return { ...p, precioSeparado: null as number | null };
  let sum: number | null = 0;
  const incluye: string[] = [];
  for (const c of p.componentes) {
    const part = byId.get(c.productoId);
    if (!part) continue;
    incluye.push(describe(part, c.opcion, c.cantidad));
    const price = unitPrice(part, c.opcion);
    sum = sum === null || price === null ? null : sum + price * c.cantidad;
  }
  return { ...p, incluye: [...incluye, ...p.incluye], precio: p.precio ?? sum, precioSeparado: sum };
}

export async function getWhatsapp() {
  const [rows] = await pool.query<RowDataPacket[]>("SELECT valor FROM ajustes WHERE clave = 'whatsapp'");
  return (rows[0]?.valor as string | undefined) ?? '';
}

export async function saveWhatsapp(value: string) {
  await pool.execute("INSERT INTO ajustes (clave, valor) VALUES ('whatsapp', ?) ON DUPLICATE KEY UPDATE valor = ?", [value, value]);
  return { whatsapp: value };
}

export async function publicCatalog() {
  const all = await listProducts();
  const byId = new Map(all.map((p) => [p.id, p]));
  return {
    whatsapp: await getWhatsapp(),
    productos: all.filter((p) => p.activo).map((p) => resolve(p, byId)),
  };
}

/** Un combo solo puede llevar productos que existan, no otros combos, con una opción válida. */
async function checkComponents(input: ProductInput) {
  if (input.categoria !== 'combo') return;
  const byId = new Map((await listProducts()).map((p) => [p.id, p]));
  for (const c of input.componentes) {
    const part = byId.get(c.productoId);
    if (!part || part.categoria === 'combo') throw badRequest('Un producto del combo ya no está disponible');
    if (part.opciones.length ? !part.opciones.some((o) => o.nombre === c.opcion) : c.opcion) {
      throw badRequest(`Elige una opción de "${part.nombre}"`);
    }
  }
}

const values = (p: ProductInput) => [
  p.categoria,
  p.nombre,
  p.descripcion,
  JSON.stringify(p.incluye),
  p.precio,
  p.unidad,
  JSON.stringify(p.opciones),
  JSON.stringify(p.categoria === 'combo' ? p.componentes : []),
  p.foto,
  p.porCantidad,
  p.activo,
  p.orden,
];

export async function createProduct(input: ProductInput, userId: number) {
  await checkComponents(input);
  const [res] = await pool.query<ResultSetHeader>(
    `INSERT INTO productos (categoria, nombre, descripcion, incluye, precio, unidad, opciones, componentes, foto, por_cantidad, activo, orden)
     VALUES (?)`,
    [values(input)],
  );
  await audit(userId, null, 'producto_creado', { productoId: res.insertId, nombre: input.nombre });
  await prunePhotos();
  return { id: res.insertId };
}

/** Combos que usan el producto, para no dejarlos incompletos sin avisar. */
async function combosUsing(productId: number) {
  return (await listProducts()).filter((p) => p.componentes.some((c) => c.productoId === productId));
}

export async function updateProduct(productId: number, input: ProductInput, userId: number) {
  await checkComponents(input);
  const combos = await combosUsing(productId);
  const broken = combos.find(
    (combo) =>
      input.categoria === 'combo' ||
      combo.componentes.some(
        (c) =>
          c.productoId === productId &&
          (input.opciones.length ? !input.opciones.some((o) => o.nombre === c.opcion) : c.opcion !== ''),
      ),
  );
  if (broken) {
    throw conflict('PRODUCT_IN_COMBO', `"${broken.nombre}" usa este producto. Edita primero ese combo.`);
  }
  const [res] = await pool.query<ResultSetHeader>(
    `UPDATE productos SET categoria = ?, nombre = ?, descripcion = ?, incluye = ?, precio = ?, unidad = ?, opciones = ?,
            componentes = ?, foto = ?, por_cantidad = ?, activo = ?, orden = ?
      WHERE id = ?`,
    [...values(input), productId],
  );
  if (!res.affectedRows) throw notFound('Producto');
  await audit(userId, null, 'producto_editado', { productoId: productId, nombre: input.nombre, precio: input.precio });
  await prunePhotos();
  return { ok: true };
}

export async function deleteProduct(productId: number, userId: number) {
  const [combo] = await combosUsing(productId);
  if (combo) throw conflict('PRODUCT_IN_COMBO', `"${combo.nombre}" usa este producto. Quítalo del combo primero.`);
  const [res] = await pool.execute<ResultSetHeader>('DELETE FROM productos WHERE id = ?', [productId]);
  if (!res.affectedRows) throw notFound('Producto');
  await audit(userId, null, 'producto_eliminado', { productoId: productId });
  await prunePhotos();
  return { ok: true };
}

// ── Fotos del catálogo

export async function savePhoto(data: Buffer) {
  const mime = Buffer.isBuffer(data) ? sniff(data) : null;
  if (!mime?.startsWith('image/')) throw new AppError(415, 'UNSUPPORTED_FILE', 'Solo se admiten fotos JPG, PNG o WEBP');
  const id = randomUUID();
  await pool.query('INSERT INTO fotos_catalogo (id, mime, datos) VALUES (?, ?, ?)', [id, mime, data]);
  return { id };
}

export async function getPhoto(id: string) {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT mime, datos FROM fotos_catalogo WHERE id = ?', [id]);
  if (!rows[0]) throw notFound('Foto');
  return { mime: rows[0].mime as string, data: rows[0].datos as Buffer };
}

/** Borra las fotos que ningún producto usa (con margen para las recién subidas). */
async function prunePhotos() {
  await pool.query(
    `DELETE FROM fotos_catalogo
      WHERE created_at < UTC_TIMESTAMP(3) - INTERVAL 1 HOUR
        AND id NOT IN (SELECT foto FROM productos)`,
  );
}

// ── Reservas

/** Fecha de hoy en Honduras, "AAAA-MM-DD". */
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Tegucigalpa' }).format(new Date());

const isRealDate = (d: string) => {
  const parsed = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(d);
};

const code = (id: number) => `R-${String(id).padStart(4, '0')}`;

const RESERVATION_COLUMNS = `id, nombre, telefono, DATE_FORMAT(fecha_evento, '%Y-%m-%d') AS fecha, lugar, notas,
  detalle, total, por_cotizar, estado, created_at`;

const toReservation = (r: RowDataPacket) => ({
  id: r.id as number,
  codigo: code(r.id),
  nombre: r.nombre as string,
  telefono: r.telefono as string,
  fecha: r.fecha as string,
  lugar: r.lugar as string,
  notas: r.notas as string,
  items: json<ReservationItem[]>(r.detalle),
  total: r.total as number,
  porCotizar: !!r.por_cotizar,
  estado: r.estado as ReservationState,
  creada: (r.created_at as Date).toISOString(),
});

async function reservationBy(column: 'id' | 'identificador_envio', value: number | string) {
  const [rows] = await pool.execute<RowDataPacket[]>(`SELECT ${RESERVATION_COLUMNS} FROM reservas WHERE ${column} = ?`, [value]);
  return rows[0] ? toReservation(rows[0]) : null;
}

/** Registra la reserva. Los precios salen del catálogo, nunca de lo que envíe el navegador. */
export async function createReservation(input: ReservationInput) {
  const repeated = await reservationBy('identificador_envio', input.identificadorEnvio);
  if (repeated) return repeated;
  if (!isRealDate(input.fecha) || input.fecha < today()) throw badRequest('Elige una fecha de hoy en adelante');

  const all = await listProducts();
  const byId = new Map(all.map((p) => [p.id, p]));
  const items: ReservationItem[] = input.items.map((item) => {
    const p = byId.get(item.productoId);
    if (!p?.activo || (p.opciones.length && !p.opciones.some((o) => o.nombre === item.opcion))) {
      throw conflict('PRODUCT_UNAVAILABLE', 'Un producto de tu lista cambió. Quítalo y agrégalo de nuevo.');
    }
    const full = resolve(p, byId);
    return {
      productoId: p.id,
      nombre: p.nombre,
      opcion: p.opciones.length ? item.opcion : '',
      cantidad: item.cantidad,
      precio: p.categoria === 'combo' ? full.precio : unitPrice(p, item.opcion),
      incluye: p.categoria === 'combo' ? full.incluye : [],
    };
  });
  const total = items.reduce((sum, i) => sum + (i.precio ?? 0) * i.cantidad, 0);
  if (total > 4_000_000_000) throw badRequest('La cantidad es demasiado grande');

  try {
    const [res] = await pool.execute<ResultSetHeader>(
      `INSERT INTO reservas (nombre, telefono, fecha_evento, lugar, notas, detalle, total, por_cotizar, identificador_envio)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.nombre,
        input.telefono,
        input.fecha,
        input.lugar,
        input.notas,
        JSON.stringify(items),
        total,
        items.some((i) => i.precio === null),
        input.identificadorEnvio,
      ],
    );
    return (await reservationBy('id', res.insertId))!;
  } catch (err) {
    // Doble toque en "Reservar": las dos peticiones llegan a la vez.
    if ((err as { code?: string }).code !== 'ER_DUP_ENTRY') throw err;
    return (await reservationBy('identificador_envio', input.identificadorEnvio))!;
  }
}

export async function listReservations() {
  const [rows] = await pool.query<RowDataPacket[]>(`SELECT ${RESERVATION_COLUMNS} FROM reservas ORDER BY created_at DESC, id DESC LIMIT 500`);
  return rows.map(toReservation);
}

export async function setReservationState(id: number, estado: ReservationState, userId: number) {
  const [res] = await pool.execute<ResultSetHeader>('UPDATE reservas SET estado = ? WHERE id = ?', [estado, id]);
  if (!res.affectedRows) throw notFound('Reserva');
  await audit(userId, null, 'reserva_actualizada', { reservaId: id, estado });
  return { reservation: await reservationBy('id', id) };
}

export async function deleteReservation(id: number, userId: number) {
  const [res] = await pool.execute<ResultSetHeader>('DELETE FROM reservas WHERE id = ?', [id]);
  if (!res.affectedRows) throw notFound('Reserva');
  await audit(userId, null, 'reserva_eliminada', { reservaId: id });
  return { ok: true };
}
