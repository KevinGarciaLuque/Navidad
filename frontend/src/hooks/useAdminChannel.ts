import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { adminSession } from '../lib/adminSession';
import { API_URL } from '../lib/config';
import type { AdminMessage, Presence } from '../lib/types';

/** Eventos del servidor que cambian lo que muestra el panel. */
const REFRESH_EVENTS = [
  'event:state',
  'heart:updated',
  'message:approved',
  'message:removed',
  'message:rejected',
  'event:capacity-updated',
  'event:paused',
  'event:resumed',
  'event:completed',
  'celebration:start',
  'celebration:reset',
] as const;

interface Handlers {
  /** Algo cambió: el panel vuelve a pedir datos (agrupado para no saturar). */
  onChange?: () => void;
  /** Llegó un mensaje nuevo (para avisar al moderador). */
  onReceived?: (message: AdminMessage) => void;
  onCelebration?: () => void;
}

/**
 * Canal en tiempo real del administrador: conexión propia autenticada con el JWT,
 * unida a la sala privada del evento. Al reconectar se vuelve a unir y refresca todo.
 */
export function useAdminChannel(eventId: number | undefined, handlers: Handlers) {
  const [connected, setConnected] = useState(false);
  const [presence, setPresence] = useState<Presence | null>(null);
  const ref = useRef(handlers);
  useLayoutEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    const session = adminSession.get();
    if (!eventId || !session) return;
    const socket: Socket = io(API_URL, {
      auth: { token: session.token },
      transports: ['websocket', 'polling'],
      reconnectionDelay: 800,
      reconnectionDelayMax: 6000,
    });

    let timer: number | undefined;
    const refresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => ref.current.onChange?.(), 250);
    };

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('admin:join', { eventId }, (ack: { ok: boolean; error?: { code: string } }) => {
        if (!ack?.ok && ack?.error?.code === 'UNAUTHORIZED') adminSession.clear();
        refresh();
      });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', (err) => {
      if (err.message === 'INVALID_TOKEN') adminSession.clear();
    });
    socket.on('presence:updated', (p: Presence) => setPresence(p));
    socket.on('message:received', ({ message }: { message: AdminMessage }) => {
      ref.current.onReceived?.(message);
      refresh();
    });
    socket.on('celebration:start', () => ref.current.onCelebration?.());
    REFRESH_EVENTS.forEach((name) => socket.on(name, refresh));

    return () => {
      window.clearTimeout(timer);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [eventId]);

  return { connected, presence, setPresence };
}
