import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { attachIo } from '../src/realtime/notifier.js';
import { getAdmin, newEvent } from './helpers.js';

const app = createApp();
let admin: string;
let seq = 0;

beforeAll(async () => {
  attachIo(null);
  admin = (await getAdmin()).token;
});
afterAll(async () => {
  await pool.end();
});

const as = (token: string) => ({ Authorization: `Bearer ${token}` });

async function newClient(over: Record<string, unknown> = {}) {
  const correo = `cliente-${Date.now()}-${seq++}@pruebas.local`;
  const password = 'ClaveDelCliente2026';
  const created = await request(app)
    .post('/api/admin/clients')
    .set(as(admin))
    .send({ nombre: 'Salón Las Flores', maxEventos: 2, correo, password, ...over });
  expect(created.status).toBe(201);
  const login = await request(app).post('/api/auth/login').send({ correo, password });
  return { id: created.body.id as number, correo, password, login, token: login.body.token as string };
}

async function newInvitation(token: string, titulo = 'Ana & Luis') {
  const res = await request(app)
    .post('/api/admin/invitations')
    .set(as(token))
    .send({ tipo: 'boda', titulo, fecha: '2027-02-14T16:00' });
  expect(res.status).toBe(201);
  return res.body as { eventId: number; slug: string };
}

async function publish(token: string, eventId: number, change: (c: any) => void = () => {}) {
  const { body } = await request(app).get(`/api/admin/events/${eventId}/invitation`).set(as(token));
  const { tipo, slug, contenido } = body.invitation;
  change(contenido);
  return request(app).put(`/api/admin/events/${eventId}/invitation`).set(as(token)).send({ tipo, slug, publicada: true, contenido });
}

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 1)]);

describe('Aislamiento entre clientes', () => {
  it('cada cliente ve solo sus eventos', async () => {
    const a = await newClient();
    const b = await newClient();
    const mine = await newInvitation(a.token);
    const list = await request(app).get('/api/admin/events').set(as(b.token));
    expect(list.body.events).toEqual([]);
    const own = await request(app).get('/api/admin/events').set(as(a.token));
    expect(own.body.events.map((e: any) => e.id)).toEqual([mine.eventId]);
  });

  it.each([
    ['get', ''],
    ['get', '/invitation'],
    ['get', '/guests'],
    ['get', '/messages'],
    ['get', '/export.csv'],
    ['get', '/state'],
    ['get', '/logs'],
    ['patch', ''],
    ['patch', '/config'],
    ['post', '/status'],
    ['post', '/files'],
    ['put', '/invitation'],
  ] as const)('no permite %s /events/:id%s de otro cliente', async (method, path) => {
    const a = await newClient();
    const b = await newClient();
    const { eventId } = await newInvitation(a.token);
    const res = await request(app)[method](`/api/admin/events/${eventId}${path}`).set(as(b.token)).send({});
    expect(res.status).toBe(404);
  });

  it('no permite moderar mensajes de otro cliente ni de la plataforma', async () => {
    const b = await newClient();
    const ev = await newEvent(5, { moderacion: true });
    const sent = await request(app)
      .post(`/api/public/events/${ev.codigo}/messages`)
      .send({ nombre: 'Luis Gómez', mensaje: 'Felicidades', color: 'rosa', identificadorEnvio: randomUUID() });
    const res = await request(app).post(`/api/admin/messages/${sent.body.message.id}/approve`).set(as(b.token));
    expect(res.status).toBe(404);
  });

  it('un cliente no puede administrar clientes', async () => {
    const a = await newClient();
    expect((await request(app).get('/api/admin/clients').set(as(a.token))).status).toBe(403);
  });

  it('respeta el número de eventos del plan', async () => {
    const a = await newClient({ maxEventos: 1 });
    await newInvitation(a.token);
    const res = await request(app).post('/api/admin/invitations').set(as(a.token)).send({ tipo: 'xv', titulo: 'Sofía', fecha: '' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_LIMIT');
  });

  it('suspender al cliente corta su sesión, su acceso y su invitación', async () => {
    const a = await newClient();
    const { eventId, slug } = await newInvitation(a.token);
    await publish(a.token, eventId);
    expect((await request(app).get(`/api/public/invitations/${slug}`)).status).toBe(200);

    await request(app).patch(`/api/admin/clients/${a.id}`).set(as(admin)).send({ estado: 'suspendido' });

    expect((await request(app).get('/api/admin/events').set(as(a.token))).status).toBe(403);
    expect((await request(app).post('/api/auth/login').send({ correo: a.correo, password: a.password })).status).toBe(403);
    expect((await request(app).get(`/api/public/invitations/${slug}`)).status).toBe(404);
  });

  it('una cuenta vencida no puede entrar', async () => {
    const a = await newClient({ venceEl: '2020-01-01' });
    expect(a.login.status).toBe(403);
    expect(a.login.body.error.code).toBe('ACCOUNT_SUSPENDED');
  });

  it('la página principal no muestra eventos de clientes', async () => {
    const a = await newClient();
    const { eventId } = await newInvitation(a.token);
    const res = await request(app).get('/api/public/current');
    expect(res.body.event?.id).not.toBe(eventId);
  });
});

describe('Invitaciones', () => {
  it('nace como borrador y solo se ve al publicarla', async () => {
    const a = await newClient();
    const { eventId, slug } = await newInvitation(a.token, 'María José & Andrés');
    expect(slug).toMatch(/^maria-jose-y-andres/);
    expect((await request(app).get(`/api/public/invitations/${slug}`)).status).toBe(404);
    expect((await publish(a.token, eventId)).status).toBe(200);
    const res = await request(app).get(`/api/public/invitations/${slug}`);
    expect(res.body).toMatchObject({ tipo: 'boda', pregunta: '¿Qué les deseas a los novios?' });
    expect(res.body.contenido.titulo).toBe('María José & Andrés');
  });

  it('no repite enlaces', async () => {
    const a = await newClient();
    const first = await newInvitation(a.token, 'Carla y Pedro');
    const second = await newInvitation(a.token, 'Carla y Pedro');
    expect(second.slug).not.toBe(first.slug);
  });

  it.each([
    ['video fuera de YouTube/Vimeo', (c: any) => (c.videoUrl = 'https://malo.example/video')],
    ['enlace javascript', (c: any) => (c.lugar.enlaceMapa = 'javascript:alert(1)')],
    ['playlist que no es de Spotify', (c: any) => (c.spotifyUrl = 'https://open.spotify.com.malo.example/x')],
    ['foto inexistente', (c: any) => (c.galeria = [randomUUID()])],
  ])('rechaza %s', async (_label, change) => {
    const a = await newClient();
    const { eventId } = await newInvitation(a.token);
    expect((await publish(a.token, eventId, change)).status).toBe(400);
  });

  it('sube una foto, la sirve y no deja usarla en el evento de otro', async () => {
    const a = await newClient();
    const b = await newClient();
    const mine = await newInvitation(a.token);
    const other = await newInvitation(b.token);
    const up = await request(app)
      .post(`/api/admin/events/${mine.eventId}/files`)
      .set(as(a.token))
      .set('Content-Type', 'image/jpeg')
      .send(JPEG);
    expect(up.status).toBe(201);
    const got = await request(app).get(`/api/public/files/${up.body.id}`);
    expect(got.headers['content-type']).toBe('image/jpeg');
    const part = await request(app).get(`/api/public/files/${up.body.id}`).set('Range', 'bytes=0-3');
    expect(part.status).toBe(206);
    expect(part.headers['content-range']).toBe(`bytes 0-3/${JPEG.length}`);
    expect((await publish(b.token, other.eventId, (c) => (c.galeria = [up.body.id]))).status).toBe(400);
    expect((await publish(a.token, mine.eventId, (c) => (c.galeria = [up.body.id]))).status).toBe(200);
  });

  it('rechaza archivos que no son foto ni MP3 aunque digan serlo', async () => {
    const a = await newClient();
    const { eventId } = await newInvitation(a.token);
    const res = await request(app)
      .post(`/api/admin/events/${eventId}/files`)
      .set(as(a.token))
      .set('Content-Type', 'image/png')
      .send(Buffer.from('<svg onload=alert(1)></svg>'));
    expect(res.status).toBe(415);
  });
});

describe('Confirmación de asistencia', () => {
  const rsvp = (over: Record<string, unknown> = {}) => ({
    nombre: 'Carlos Méndez',
    asistira: true,
    acompanantes: 2,
    identificadorEnvio: randomUUID(),
    ...over,
  });

  it('guarda, cuenta personas y permite cambiar la respuesta sin duplicar', async () => {
    const a = await newClient();
    const { eventId, slug } = await newInvitation(a.token);
    await publish(a.token, eventId);
    const body = rsvp();
    expect((await request(app).post(`/api/public/invitations/${slug}/rsvp`).send(body)).status).toBe(201);
    let list = await request(app).get(`/api/admin/events/${eventId}/guests`).set(as(a.token));
    expect(list.body.resumen).toEqual({ confirmados: 1, personas: 3, noAsisten: 0 });

    await request(app).post(`/api/public/invitations/${slug}/rsvp`).send({ ...body, asistira: false });
    list = await request(app).get(`/api/admin/events/${eventId}/guests`).set(as(a.token));
    expect(list.body.resumen).toEqual({ confirmados: 0, personas: 0, noAsisten: 1 });
  });

  it('respeta el máximo de acompañantes y la fecha límite', async () => {
    const a = await newClient();
    const { eventId, slug } = await newInvitation(a.token);
    await publish(a.token, eventId);
    expect((await request(app).post(`/api/public/invitations/${slug}/rsvp`).send(rsvp({ acompanantes: 5 }))).status).toBe(400);
    await publish(a.token, eventId, (c) => (c.confirmacion.fechaLimite = '2020-01-01'));
    const late = await request(app).post(`/api/public/invitations/${slug}/rsvp`).send(rsvp());
    expect(late.body.error.code).toBe('RSVP_CLOSED');
  });
});
