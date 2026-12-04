import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { attachIo } from '../src/realtime/notifier.js';
import { ADMIN, getAdmin, newEvent } from './helpers.js';

const app = createApp();
let token: string;

beforeAll(async () => {
  attachIo(null);
  token = (await getAdmin()).token;
});
afterAll(async () => {
  await pool.end();
});

const body = (over: Record<string, unknown> = {}) => ({
  nombre: 'María José Pérez',
  mensaje: 'Saludar a cada persona por su nombre.',
  color: 'rosa',
  identificadorEnvio: randomUUID(),
  ...over,
});

describe('Validación del formulario de participación', () => {
  it.each([
    ['nombre vacío', { nombre: '   ' }],
    ['nombre ausente', { nombre: undefined }],
    ['mensaje vacío', { mensaje: '' }],
    ['color inválido', { color: 'negro' }],
    ['sin identificador de envío', { identificadorEnvio: undefined }],
  ])('rechaza %s con 400', async (_label, over) => {
    const ev = await newEvent(5);
    const res = await request(app).post(`/api/public/events/${ev.codigo}/messages`).send(body(over));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('respeta la longitud máxima configurada (120 por defecto)', async () => {
    const ev = await newEvent(5);
    const res = await request(app)
      .post(`/api/public/events/${ev.codigo}/messages`)
      .send(body({ mensaje: 'a'.repeat(121) }));
    expect(res.status).toBe(400);
    const ok = await request(app)
      .post(`/api/public/events/${ev.codigo}/messages`)
      .send(body({ mensaje: '❤'.repeat(120) }));
    expect(ok.status).toBe(201);
  });

  it('elimina etiquetas HTML (protección XSS) y responde 201 solo tras guardar', async () => {
    const ev = await newEvent(5);
    const res = await request(app)
      .post(`/api/public/events/${ev.codigo}/messages`)
      .send(body({ nombre: '<b>Luis</b> Gómez', mensaje: '<script>alert(1)</script>Ayudar siempre <img src=x onerror=alert(1)>' }));
    expect(res.status).toBe(201);
    expect(res.body.message.nombre).toBe('Luis Gómez');
    expect(res.body.message.mensaje).toBe('alert(1)Ayudar siempre');
    const state = await request(app).get(`/api/public/events/${ev.codigo}`);
    expect(state.body.messages[0].mensaje).toBe('alert(1)Ayudar siempre');
  });

  it('un reenvío idéntico devuelve 200 con el mismo mensaje', async () => {
    const ev = await newEvent(5);
    const b = body();
    const first = await request(app).post(`/api/public/events/${ev.codigo}/messages`).send(b);
    const second = await request(app).post(`/api/public/events/${ev.codigo}/messages`).send(b);
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.message.id).toBe(first.body.message.id);
  });

  it('expone el evento vigente para la página principal', async () => {
    const ev = await newEvent(5);
    const res = await request(app).get('/api/public/current');
    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ estado: 'activo' });
    expect(typeof res.body.event.codigo).toBe('string');
    expect(ev.codigo).toBeTruthy();
  });

  it('CORS: en desarrollo acepta la red local y rechaza orígenes externos', async () => {
    const lan = await request(app).get('/api/health').set('Origin', 'http://192.168.1.40:5173');
    expect(lan.headers['access-control-allow-origin']).toBe('http://192.168.1.40:5173');
    const ext = await request(app).get('/api/health').set('Origin', 'https://sitio-malicioso.com');
    expect(ext.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('evento inexistente devuelve 404', async () => {
    const res = await request(app).get('/api/public/events/NOEXISTE');
    expect(res.status).toBe(404);
  });
});

describe('Autenticación y panel administrativo', () => {
  it('rechaza credenciales incorrectas y rutas sin token', async () => {
    const bad = await request(app).post('/api/auth/login').send({ correo: ADMIN.correo, password: 'incorrecta' });
    expect(bad.status).toBe(401);
    expect((await request(app).get('/api/admin/events')).status).toBe(401);
    expect((await request(app).get('/api/admin/events').set('Authorization', 'Bearer abc.def.ghi')).status).toBe(401);
  });

  it('flujo completo: login, crear, abrir, recibir, aprobar, cambiar capacidad, exportar', async () => {
    const login = await request(app).post('/api/auth/login').send(ADMIN);
    expect(login.status).toBe(200);
    const auth = { Authorization: `Bearer ${login.body.token}` };

    const codigo = `API${Date.now().toString(36).toUpperCase()}`;
    const created = await request(app).post('/api/admin/events').set(auth).send({ nombre: 'Evento API', capacidad: 4, codigo });
    expect(created.status).toBe(201);
    const id = created.body.event.id;
    expect(created.body.event.estado).toBe('borrador');
    expect(created.body.config.maxCaracteres).toBe(120);

    expect((await request(app).post(`/api/admin/events/${id}/status`).set(auth).send({ action: 'open' })).body.event.estado).toBe('activo');

    const sent = await request(app).post(`/api/public/events/${codigo}/messages`).send(body({ mensaje: '=SUMA(A1)' }));
    expect(sent.body.estado).toBe('pendiente');

    const pending = await request(app).get(`/api/admin/events/${id}/messages?estado=pendiente`).set(auth);
    expect(pending.body.messages).toHaveLength(1);

    const approved = await request(app).post(`/api/admin/messages/${sent.body.message.id}/approve`).set(auth);
    expect(approved.body.message.posicion).toBe(0);

    const cap = await request(app).patch(`/api/admin/events/${id}/capacity`).set(auth).send({ capacidad: 1 });
    expect(cap.status).toBe(200);
    expect(cap.body.celebracion).toBe(true);
    expect(cap.body.state.event.estado).toBe('completado');
    const low = await request(app).patch(`/api/admin/events/${id}/capacity`).set(auth).send({ capacidad: 0 });
    expect(low.status).toBe(400);

    const cfg = await request(app).patch(`/api/admin/events/${id}/config`).set(auth).send({ volumen: 40, colores: ['rosa', 'rosa', 'azul'] });
    expect(cfg.body.config).toMatchObject({ volumen: 40, colores: ['rosa', 'azul'] });

    const csv = await request(app).get(`/api/admin/events/${id}/export.csv`).set(auth);
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text.charCodeAt(0)).toBe(0xfeff);
    expect(csv.text).toContain(`"'=SUMA(A1)"`); // inyección de fórmulas neutralizada

    const logs = await request(app).get(`/api/admin/events/${id}/logs`).set(auth);
    expect(logs.body.logs.map((l: { accion: string }) => l.accion)).toEqual(
      expect.arrayContaining(['evento_creado', 'evento_open', 'mensaje_aprobado', 'capacidad_modificada']),
    );
  });
});
