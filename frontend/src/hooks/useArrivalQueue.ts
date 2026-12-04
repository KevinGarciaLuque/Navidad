import { useCallback, useEffect, useRef, useState } from 'react';
import type { EventConfig, PublicMessage } from '../lib/types';

export type ArrivalPhase = 'spotlight' | 'flight' | 'landed';

export interface Arrival {
  message: PublicMessage;
  phase: ArrivalPhase;
  /** Tiempos efectivos (ms) de esta llegada, ya ajustados a la velocidad. */
  entry: number;
  hold: number;
  flight: number;
  fast: boolean;
}

interface Options {
  config: Pick<EventConfig, 'duracionMensaje' | 'duracionAnimacion' | 'velocidad'> | undefined;
  onSpotlight?: (a: Arrival) => void;
  onFlight?: (a: Arrival) => void;
  onLand?: (a: Arrival) => void;
  /** Se llama cada vez que la cola queda vacía. */
  onIdle?: () => void;
}

const ENTRY_MS = 1100;
const SETTLE_MS = 900;

/**
 * Cola de animaciones de llegada: los mensajes aprobados se muestran de uno en uno
 * (primer plano → vuelo → aterrizaje) aunque lleguen varios a la vez.
 * En velocidad "auto" se acelera cuando hay mensajes esperando.
 */
export function useArrivalQueue({ config, onSpotlight, onFlight, onLand, onIdle }: Options) {
  const queue = useRef<PublicMessage[]>([]);
  const seen = useRef(new Set<number>());
  const busy = useRef(false);
  const timers = useRef<number[]>([]);
  const cb = useRef({ config, onSpotlight, onFlight, onLand, onIdle });
  useEffect(() => {
    cb.current = { config, onSpotlight, onFlight, onLand, onIdle };
  });

  const configRef = useRef(config);
  /** Actualiza los tiempos configurados (se aplican a la siguiente llegada). */
  const setConfig = useCallback((c: Options['config']) => {
    configRef.current = c;
  }, []);

  const [current, setCurrent] = useState<Arrival | null>(null);
  /** Mensajes que aún no aterrizan: el corazón no los muestra todavía. */
  const [pendingIds, setPendingIds] = useState<Set<number>>(() => new Set());

  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const pump = useCallback(() => {
    if (busy.current) return;
    const next = queue.current.shift();
    if (!next) {
      cb.current.onIdle?.();
      return;
    }
    busy.current = true;
    const cfg = configRef.current ?? cb.current.config;
    const waiting = queue.current.length;
    const fast = cfg?.velocidad === 'rapida' || (cfg?.velocidad !== 'normal' && waiting >= 2);
    const baseHold = cfg?.duracionMensaje ?? 5000;
    const baseFlight = cfg?.duracionAnimacion ?? 2200;
    const arrival: Arrival = {
      message: next,
      phase: 'spotlight',
      entry: fast ? 700 : ENTRY_MS,
      hold: fast ? Math.max(1600, baseHold * (waiting >= 5 ? 0.3 : 0.45)) : baseHold,
      flight: fast ? Math.max(900, baseFlight * 0.6) : baseFlight,
      fast,
    };
    setCurrent(arrival);
    cb.current.onSpotlight?.(arrival);

    later(arrival.entry + arrival.hold, () => {
      const flying = { ...arrival, phase: 'flight' as const };
      setCurrent(flying);
      cb.current.onFlight?.(flying);
      later(arrival.flight, () => {
        const landed = { ...arrival, phase: 'landed' as const };
        setCurrent(landed);
        setPendingIds((prev) => {
          const n = new Set(prev);
          n.delete(next.id);
          return n;
        });
        cb.current.onLand?.(landed);
        later(arrival.fast ? 450 : SETTLE_MS, () => {
          setCurrent(null);
          busy.current = false;
          pump();
        });
      });
    });
  }, []);

  /** Agrega un mensaje recién aprobado (los repetidos se ignoran). */
  const enqueue = useCallback(
    (message: PublicMessage) => {
      if (seen.current.has(message.id)) return;
      seen.current.add(message.id);
      queue.current.push(message);
      setPendingIds((prev) => new Set(prev).add(message.id));
      pump();
    },
    [pump],
  );

  /** Marca mensajes como ya presentes (estado inicial o reconexión): no se animan. */
  const markSeen = useCallback((ids: number[]) => {
    ids.forEach((id) => seen.current.add(id));
  }, []);

  /** Un mensaje retirado por moderación sale de la cola si aún no se mostró. */
  const drop = useCallback((id: number) => {
    queue.current = queue.current.filter((m) => m.id !== id);
    setPendingIds((prev) => {
      if (!prev.has(id)) return prev;
      const n = new Set(prev);
      n.delete(id);
      return n;
    });
  }, []);

  const isIdle = useCallback(() => !busy.current && queue.current.length === 0, []);

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
    },
    [],
  );

  return { current, pendingIds, enqueue, markSeen, drop, isIdle, setConfig };
}
