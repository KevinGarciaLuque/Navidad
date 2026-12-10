import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { corsOriginCallback } from '../config/cors.js';
import { verifyToken } from '../services/authService.js';
import { getEventIdByCode, getEventRow, getPublicState } from '../services/eventService.js';
import { assertEventAccess, assertEventAvailable, resolveTenant } from '../services/tenantService.js';
import { attachIo, emitAdmin, rooms } from './notifier.js';

type Role = 'pantalla' | 'participante' | 'admin';
type Ack = (response: { ok: boolean; state?: unknown; error?: { code: string; message: string } }) => void;

let io: Server | null = null;

export function initSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: { origin: corsOriginCallback },
    pingInterval: 20000,
    pingTimeout: 20000,
    // Si una pantalla pierde la red unos segundos, recupera salas y eventos perdidos.
    connectionStateRecovery: { maxDisconnectionDuration: 2 * 60 * 1000, skipMiddlewares: true },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token === 'string' && token) {
      try {
        socket.data.user = verifyToken(token);
      } catch {
        return next(new Error('INVALID_TOKEN'));
      }
    }
    next();
  });

  io.on('connection', (socket) => {
    socket.on('event:join', async (payload: unknown, ack?: Ack) => {
      const reply = typeof ack === 'function' ? ack : () => undefined;
      try {
        const { codigo, rol } = (payload ?? {}) as { codigo?: unknown; rol?: unknown };
        if (typeof codigo !== 'string' || !/^[A-Za-z0-9-]{4,32}$/.test(codigo)) throw new Error('INVALID_CODE');
        const role: Role = rol === 'pantalla' ? 'pantalla' : 'participante';
        await assertEventAvailable(codigo.toUpperCase());
        const eventId = await getEventIdByCode(codigo.toUpperCase());
        leaveCurrent(socket);
        socket.data.eventId = eventId;
        socket.data.rol = role;
        await socket.join(rooms.event(eventId));
        reply({ ok: true, state: await getPublicState(eventId) });
        schedulePresence(eventId);
      } catch {
        reply({ ok: false, error: { code: 'EVENT_NOT_FOUND', message: 'Evento no encontrado' } });
      }
    });

    socket.on('admin:join', async (payload: unknown, ack?: Ack) => {
      const reply = typeof ack === 'function' ? ack : () => undefined;
      if (!socket.data.user) return reply({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Debes iniciar sesión' } });
      try {
        const eventId = Number((payload as { eventId?: unknown })?.eventId);
        if (!Number.isInteger(eventId) || eventId <= 0) throw new Error('INVALID');
        await assertEventAccess(eventId, await resolveTenant(socket.data.user.id));
        await getEventRow(eventId);
        leaveCurrent(socket);
        socket.data.eventId = eventId;
        socket.data.rol = 'admin';
        await socket.join(rooms.admin(eventId));
        reply({ ok: true, state: await getPublicState(eventId) });
        schedulePresence(eventId);
      } catch {
        reply({ ok: false, error: { code: 'EVENT_NOT_FOUND', message: 'Evento no encontrado' } });
      }
    });

    socket.on('disconnect', () => {
      if (socket.data.eventId) schedulePresence(socket.data.eventId);
    });
  });

  attachIo(io);
  return io;
}

function leaveCurrent(socket: Socket) {
  const prev = socket.data.eventId as number | undefined;
  if (!prev) return;
  socket.leave(rooms.event(prev));
  socket.leave(rooms.admin(prev));
  schedulePresence(prev);
}

export async function getPresence(eventId: number) {
  if (!io) return { participantes: 0, pantallas: 0, administradores: 0 };
  const sockets = await io.in([rooms.event(eventId), rooms.admin(eventId)]).fetchSockets();
  const count = (r: Role) => sockets.filter((s) => s.data.rol === r).length;
  return { participantes: count('participante'), pantallas: count('pantalla'), administradores: count('admin') };
}

// Agrupa los cambios de presencia para no saturar el panel cuando entran 100 celulares a la vez.
const pending = new Map<number, NodeJS.Timeout>();
function schedulePresence(eventId: number) {
  if (pending.has(eventId)) return;
  pending.set(
    eventId,
    setTimeout(async () => {
      pending.delete(eventId);
      emitAdmin(eventId, 'presence:updated', await getPresence(eventId));
    }, 750),
  );
}

export async function closeSocket() {
  for (const t of pending.values()) clearTimeout(t);
  pending.clear();
  attachIo(null);
  await io?.close();
  io = null;
}
