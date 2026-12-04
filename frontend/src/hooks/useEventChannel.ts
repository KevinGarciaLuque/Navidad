import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getSocket } from '../lib/socket';
import type { EventStats, PublicMessage, PublicState } from '../lib/types';

export type ChannelRole = 'pantalla' | 'participante';

export interface ChannelHandlers {
  onApproved?: (message: PublicMessage, stats: EventStats) => void;
  onCelebration?: (payload: { replay: boolean; duracion: number }) => void;
  onCelebrationReset?: () => void;
}

interface JoinAck {
  ok: boolean;
  state?: PublicState;
  error?: { code: string; message: string };
}

/**
 * Se une a la sala del evento y mantiene su estado sincronizado.
 * En cada (re)conexión vuelve a pedir el estado completo: el backend es la fuente de verdad.
 */
export function useEventChannel(codigo: string | undefined, rol: ChannelRole, handlers: ChannelHandlers = {}) {
  const [state, setState] = useState<PublicState | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handlersRef = useRef(handlers);
  useLayoutEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!codigo) return;
    const socket = getSocket();
    let alive = true;

    const join = () => {
      socket.emit('event:join', { codigo, rol }, (ack: JoinAck) => {
        if (!alive) return;
        if (ack?.ok && ack.state) {
          setState(ack.state);
          setError(null);
        } else {
          setError(ack?.error?.message ?? 'Evento no encontrado');
        }
      });
    };
    const onConnect = () => {
      setConnected(true);
      join();
    };
    const onDisconnect = () => setConnected(false);
    const replace = (next: PublicState) => setState(next);

    const onApproved = ({ message, stats }: { message: PublicMessage; stats: EventStats }) => {
      setState((prev) =>
        prev
          ? {
              ...prev,
              stats,
              messages: [...prev.messages.filter((m) => m.id !== message.id), message].sort(
                (a, b) => (a.posicion ?? 0) - (b.posicion ?? 0),
              ),
            }
          : prev,
      );
      handlersRef.current.onApproved?.(message, stats);
    };
    const onRemoved = ({ id, stats }: { id: number; stats: EventStats }) => {
      setState((prev) => (prev ? { ...prev, stats, messages: prev.messages.filter((m) => m.id !== id) } : prev));
    };
    const onPause = ({ estado }: { estado: PublicState['event']['estado'] }) =>
      setState((prev) => (prev ? { ...prev, event: { ...prev.event, estado, recepcionAbierta: estado === 'activo' } } : prev));
    const onCelebration = (p: { replay: boolean; duracion: number }) => handlersRef.current.onCelebration?.(p);
    const onReset = () => handlersRef.current.onCelebrationReset?.();

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('event:state', replace);
    socket.on('heart:updated', replace);
    socket.on('message:approved', onApproved);
    socket.on('message:removed', onRemoved);
    socket.on('event:paused', onPause);
    socket.on('event:resumed', onPause);
    socket.on('celebration:start', onCelebration);
    socket.on('celebration:reset', onReset);
    if (socket.connected) onConnect();

    return () => {
      alive = false;
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('event:state', replace);
      socket.off('heart:updated', replace);
      socket.off('message:approved', onApproved);
      socket.off('message:removed', onRemoved);
      socket.off('event:paused', onPause);
      socket.off('event:resumed', onPause);
      socket.off('celebration:start', onCelebration);
      socket.off('celebration:reset', onReset);
    };
  }, [codigo, rol]);

  return { state, setState, connected, error };
}
