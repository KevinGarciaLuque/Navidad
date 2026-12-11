import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { getAdmin } from './helpers.js';

const app = createApp();
let admin: string;
const created: number[] = [];

beforeAll(async () => {
  admin = (await getAdmin()).token;
});
afterAll(async () => {
  // Primero los combos (se crearon al final) y luego sus partes.
  for (const id of created.reverse()) await pool.execute('DELETE FROM productos WHERE id = ?', [id]);
  await pool.end();
});

const as = (token: string) => ({ Authorization: `Bearer ${token}` });
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);

async function product(body: Record<string, unknown>) {
  const res = await request(app).post('/api/admin/catalog/products').set(as(admin)).send({ categoria: 'mobiliario', nombre: 'Silla de prueba', ...body });
  expect(res.status).toBe(201);
  created.push(res.body.id);
  return res.body.id as number;
}

const catalog = async () => (await request(app).get('/api/public/catalog')).body;
const find = async (id: number) => (await catalog()).productos.find((p: any) => p.id === id);

const reservation = (items: unknown[], over: Record<string, unknown> = {}) => ({
  nombre: 'María López',
  telefono: '+504 9999-9999',
  fecha: '2030-05-18',
  lugar: 'Salón Las Flores, Tegucigalpa',
  items,
  identificadorEnvio: randomUUID(),
  ...over,
});
const reserve = (body: object) => request(app).post('/api/public/reservations').send(body);

describe('Catálogo', () => {
  it('trae los productos iniciales, con mobiliario por cotizar', async () => {
    const { productos } = await catalog();
    expect(productos.find((p: any) => p.id === 3)).toMatchObject({ nombre: 'Sillas', precio: null, porCantidad: true });
    expect(productos.find((p: any) => p.id === 6).precio).toBe(8000);
  });

  it('el combo sin precio propio cuesta la suma de sus partes', async () => {
    const combo = await find(11);
    expect(combo.precio).toBe(22000);
    expect(combo.precioSeparado).toBe(22000);
    expect(combo.incluye).toContain('Pista de vinil blanco (5 × 5 m)');
  });

  it('el dueño pone precios y arma combos con descuento', async () => {
    const chair = await product({ precio: 15, porCantidad: true });
    const combo = await product({ categoria: 'combo', nombre: 'Combo de prueba', precio: 1200, componentes: [{ productoId: chair, cantidad: 100 }] });
    expect(await find(combo)).toMatchObject({ precio: 1200, precioSeparado: 1500, incluye: ['100 × Silla de prueba'] });
  });

  it('no deja borrar un producto que está en un combo', async () => {
    const part = await product({ precio: 10 });
    await product({ categoria: 'combo', nombre: 'Combo con parte', componentes: [{ productoId: part, cantidad: 1 }] });
    const res = await request(app).delete(`/api/admin/catalog/products/${part}`).set(as(admin));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PRODUCT_IN_COMBO');
  });

  it('rechaza un combo vacío o con una opción que no existe', async () => {
    const base = { categoria: 'combo', nombre: 'Combo malo' };
    const empty = await request(app).post('/api/admin/catalog/products').set(as(admin)).send(base);
    expect(empty.status).toBe(400);
    const badOption = await request(app).post('/api/admin/catalog/products').set(as(admin))
      .send({ ...base, componentes: [{ productoId: 8, opcion: '9 × 9 m', cantidad: 1 }] });
    expect(badOption.status).toBe(400);
  });

  it('los productos ocultos no aparecen al público', async () => {
    const hidden = await product({ activo: false });
    expect(await find(hidden)).toBeUndefined();
  });

  it('sube y sirve fotos, y rechaza lo que no es imagen', async () => {
    const up = await request(app).post('/api/admin/catalog/photos').set(as(admin)).set('Content-Type', 'image/jpeg').send(JPEG);
    expect(up.status).toBe(201);
    const got = await request(app).get(`/api/public/catalog/photos/${up.body.id}`);
    expect(got.status).toBe(200);
    expect(got.headers['content-type']).toBe('image/jpeg');
    const bad = await request(app).post('/api/admin/catalog/photos').set(as(admin)).set('Content-Type', 'image/jpeg').send(Buffer.from('esto no es una foto'));
    expect(bad.status).toBe(415);
  });

  it('un cliente de invitaciones no puede tocar el catálogo ni ver reservas', async () => {
    const correo = `renta-${Date.now()}@pruebas.local`;
    const password = 'ClaveDelCliente2026';
    await request(app).post('/api/admin/clients').set(as(admin)).send({ nombre: 'Otro negocio', maxEventos: 1, correo, password });
    const { token } = (await request(app).post('/api/auth/login').send({ correo, password })).body;
    for (const path of ['/api/admin/catalog', '/api/admin/reservations']) {
      expect((await request(app).get(path).set(as(token))).status).toBe(403);
    }
    expect((await request(app).get('/api/admin/reservations')).status).toBe(401);
  });

  it('guarda el WhatsApp del negocio', async () => {
    const res = await request(app).put('/api/admin/catalog/settings').set(as(admin)).send({ whatsapp: '+504 9999-8888' });
    expect(res.body.whatsapp).toBe('50499998888');
    expect((await catalog()).whatsapp).toBe('50499998888');
    await request(app).put('/api/admin/catalog/settings').set(as(admin)).send({ whatsapp: '' });
  });
});

describe('Reservas', () => {
  it('calcula el total con los precios del catálogo y marca lo que falta cotizar', async () => {
    const res = await reserve(reservation([
      { productoId: 6, cantidad: 1 },
      { productoId: 8, opcion: '5 × 5 m', cantidad: 1, precio: 1 },
      { productoId: 3, cantidad: 80 },
    ]));
    expect(res.status).toBe(201);
    expect(res.body.reservation).toMatchObject({ total: 13000, porCotizar: true, estado: 'nueva' });
    expect(res.body.reservation.codigo).toMatch(/^R-\d{4,}$/);
  });

  it('reserva un combo completo guardando lo que incluye', async () => {
    const res = await reserve(reservation([{ productoId: 11, cantidad: 1 }]));
    expect(res.body.reservation.total).toBe(22000);
    expect(res.body.reservation.items[0].incluye).toHaveLength(4);
  });

  it('no duplica si se envía dos veces', async () => {
    const body = reservation([{ productoId: 10, cantidad: 1 }]);
    const [a, b] = await Promise.all([reserve(body), reserve(body)]);
    expect(a.body.reservation.id).toBe(b.body.reservation.id);
  });

  it('rechaza fechas pasadas o imposibles, listas vacías y opciones faltantes', async () => {
    const item = [{ productoId: 10, cantidad: 1 }];
    expect((await reserve(reservation(item, { fecha: '2020-01-01' }))).status).toBe(400);
    expect((await reserve(reservation(item, { fecha: '2030-02-31' }))).status).toBe(400);
    expect((await reserve(reservation([]))).status).toBe(400);
    expect((await reserve(reservation(item, { telefono: 'abc' }))).status).toBe(400);
    expect((await reserve(reservation([{ productoId: 8, cantidad: 1 }]))).status).toBe(409);
    expect((await reserve(reservation([{ productoId: 999999, cantidad: 1 }]))).status).toBe(409);
  });

  it('el dueño ve las reservas, las confirma y las elimina', async () => {
    const { body } = await reserve(reservation([{ productoId: 10, cantidad: 1 }], { nombre: 'Carlos Prueba' }));
    const id = body.reservation.id;
    const list = await request(app).get('/api/admin/reservations').set(as(admin));
    expect(list.body.reservations.find((r: any) => r.id === id).nombre).toBe('Carlos Prueba');
    const ok = await request(app).patch(`/api/admin/reservations/${id}`).set(as(admin)).send({ estado: 'confirmada' });
    expect(ok.body.reservation.estado).toBe('confirmada');
    expect((await request(app).delete(`/api/admin/reservations/${id}`).set(as(admin))).status).toBe(200);
  });
});
