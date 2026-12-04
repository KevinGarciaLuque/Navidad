import type { Server } from 'socket.io';

let io: Server | null = null;

export function attachIo(server: Server | null) {
  io = server;
}

export const rooms = {
  event: (eventId: number) => `evento:${eventId}`,
  admin: (eventId: number) => `admin:${eventId}`,
};

/** Emite a pantallas, participantes y administradores del evento. */
export function emitPublic(eventId: number, name: string, payload: unknown) {
  io?.to([rooms.event(eventId), rooms.admin(eventId)]).emit(name, payload);
}

/** Emite solo a los administradores conectados al evento. */
export function emitAdmin(eventId: number, name: string, payload: unknown) {
  io?.to(rooms.admin(eventId)).emit(name, payload);
}
