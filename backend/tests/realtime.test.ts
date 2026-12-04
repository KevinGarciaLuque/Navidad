import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as connect, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { closeSocket, getPresence, initSocket } from '../src/realtime/socket.js';
import { changeCapacity } from '../src/services/eventService.js';
import { getAdmin, newEvent, submit } from './helpers.js';

let server: http.Server;
let url: string;
const clients: Socket[] = [];

beforeAll(async () => {
  server = http.createServer(createApp());
  initSocket(server);
  await new Promise<void>((r) => server.listen(0, r));
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  clients.forEach((c) => c.close());
  await closeSocket();
  server.close();
  await pool.end();
});

function client(auth?: Record<string, string>) {
  const c = connect(url, { transports: ['websocket'], auth, reconnectionDelay: 50 });
  clients.push(c);
  return c;
}
const once = <T>(s: Socket, name: string) => new Promise<T>((r) => s.once(name, r));
const join = (s: Socket, codigo: string, rol = 'pantalla') =>
  s.emitWithAck('event:join', { codigo, rol }) as Promise<{ ok: boolean; state: any }>;

describe('Tiempo real con Socket.IO', () => {
  it('la pantalla recibe el estado al unirse y cada mensaje aprobado después del guardado', async () => {
    const ev = await newEvent(2);
    const screen = client();
    const joined = await join(screen, ev.codigo);
    expect(joined.ok).toBe(true);
    expect(joined.state.stats).toMatchObject({ capacidad: 2, aprobados: 0 });

    const approved = once<any>(screen, 'message:approved');
    await submit(ev.codigo, 1);
    const msg = await approved;
    expect(msg.message).toMatchObject({ nombre: 'Participante 1', posicion: 0 });
    expect(msg.stats.aprobados).toBe(1);

    const celebration = once<any>(screen, 'celebration:start');
    await submit(ev.codigo, 2);
    expect(await celebration).toMatchObject({ replay: false });
  });

  it('las salas separan los eventos', async () => {
    const a = await newEvent(5);
    const b = await newEvent(5);
    const screenB = client();
    await join(screenB, b.codigo);
    let leaked = false;
    screenB.on('message:approved', () => (leaked = true));
    await submit(a.codigo, 1);
    await new Promise((r) => setTimeout(r, 200));
    expect(leaked).toBe(false);
  });

  it('al reconectarse, la pantalla recupera el estado actualizado', async () => {
    const ev = await newEvent(10);
    const screen = client();
    await join(screen, ev.codigo);
    screen.disconnect();
    await Promise.all([1, 2, 3].map((i) => submit(ev.codigo, i)));
    await changeCapacity(ev.id, 8, ev.userId);
    screen.connect();
    await once(screen, 'connect');
    const rejoined = await join(screen, ev.codigo);
    expect(rejoined.state.stats).toMatchObject({ capacidad: 8, aprobados: 3 });
    expect(rejoined.state.messages).toHaveLength(3);
  });

  it('el administrador recibe mensajes pendientes y la presencia; sin token no puede unirse', async () => {
    const ev = await newEvent(5, { moderacion: true });
    const anon = client();
    expect((await anon.emitWithAck('admin:join', { eventId: ev.id })).ok).toBe(false);

    const admin = client({ token: (await getAdmin()).token });
    expect((await admin.emitWithAck('admin:join', { eventId: ev.id })).ok).toBe(true);
    const phone = client();
    const presence = once<any>(admin, 'presence:updated');
    await join(phone, ev.codigo, 'participante');
    expect((await presence).participantes).toBe(1);
    expect(await getPresence(ev.id)).toMatchObject({ participantes: 1, administradores: 1 });

    const received = once<any>(admin, 'message:received');
    let screenSaw = false;
    phone.on('message:approved', () => (screenSaw = true));
    await submit(ev.codigo, 7);
    expect((await received).message.estado).toBe('pendiente');
    expect(screenSaw).toBe(false);
  });
});
