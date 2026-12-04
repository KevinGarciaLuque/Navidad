import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { computeHeartLayout, type HeartSlot } from '../../lib/heart';
import type { PublicMessage } from '../../lib/types';
import { PostIt } from '../postit/PostIt';

export interface SlotRect {
  index: number;
  /** Centro y lado de la nota, en píxeles relativos al contenedor del corazón. */
  x: number;
  y: number;
  size: number;
  rotation: number;
}

interface Props {
  capacity: number;
  messages: PublicMessage[];
  /** Mensajes que todavía están "en vuelo" y no deben mostrarse en su espacio. */
  hiddenIds?: Set<number>;
  /** Contenido extra posicionado sobre el corazón (efectos, partículas…). */
  children?: ReactNode;
  /** Expone la geometría en píxeles (para animaciones de vuelo y aterrizaje). */
  onGeometry?: (slots: SlotRect[], box: DOMRect | null) => void;
  /** Mostrar el texto de los mensajes dentro de las notas. */
  showText?: boolean;
  /** Fracción del contenedor que ocupa el corazón. */
  fill?: number;
  className?: string;
  /** Clave que, al cambiar, produce un latido de todo el corazón. */
  beat?: number;
  /** Celebración: las notas con índice menor se iluminan (una a una). */
  glowUpTo?: number;
  /** Celebración: las notas se funden en una sola silueta luminosa. */
  fused?: boolean;
  /** Clic sobre una nota (para leerla en grande). */
  onSelect?: (message: PublicMessage) => void;
}

const SPRING = { type: 'spring', stiffness: 90, damping: 18, mass: 0.9 } as const;

/**
 * Corazón formado por Post-it: espacios vacíos semitransparentes y notas con mensaje.
 * Cuando cambia la capacidad, cada nota viaja a su nueva posición con una transición fluida.
 */
export function PostItHeart({
  capacity,
  messages,
  hiddenIds,
  children,
  onGeometry,
  showText = true,
  fill = 0.96,
  className = '',
  beat = 0,
  glowUpTo = 0,
  fused = false,
  onSelect,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((prev) => (prev.w === width && prev.h === height ? prev : { w: width, h: height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(() => computeHeartLayout(capacity), [capacity]);

  const rects: SlotRect[] = useMemo(() => {
    if (!size.w || !size.h) return [];
    const scale = Math.min(size.w / layout.bounds.width, size.h / layout.bounds.height) * fill;
    return layout.slots.map((s: HeartSlot) => ({
      index: s.index,
      x: size.w / 2 + s.x * scale,
      y: size.h / 2 + s.y * scale,
      size: layout.cell * scale * 0.9,
      rotation: s.rotation,
    }));
  }, [layout, size, fill]);

  useEffect(() => {
    onGeometry?.(rects, ref.current?.getBoundingClientRect() ?? null);
  }, [rects, onGeometry]);

  const byPosition = useMemo(() => {
    const map = new Map<number, PublicMessage>();
    for (const m of messages) if (m.posicion !== null && m.posicion < capacity) map.set(m.posicion, m);
    return map;
  }, [messages, capacity]);

  return (
    <div ref={ref} className={`relative h-full w-full ${className}`}>
      <motion.div
        className="absolute inset-0"
        animate={beat ? { scale: [1, 1.045, 0.99, 1.02, 1] } : { scale: 1 }}
        transition={{ duration: 1.1, ease: 'easeInOut' }}
        key={`beat-${beat}`}
      >
        {/* Espacios vacíos (identificados por índice) */}
        {rects.map((r) =>
          byPosition.has(r.index) && !hiddenIds?.has(byPosition.get(r.index)!.id) ? null : (
            <motion.div
              key={`slot-${r.index}`}
              className="postit-empty"
              hidden={fused}
              initial={{ opacity: 0, x: r.x - r.size / 2, y: r.y - r.size / 2, width: r.size, height: r.size, rotate: r.rotation }}
              animate={{ opacity: 1, x: r.x - r.size / 2, y: r.y - r.size / 2, width: r.size, height: r.size, rotate: r.rotation }}
              transition={SPRING}
              style={{ position: 'absolute', left: 0, top: 0 }}
            />
          ),
        )}
        {/* Notas con mensaje (identificadas por id: al reorganizarse viajan a su nuevo espacio) */}
        {rects.map((r) => {
          const msg = byPosition.get(r.index);
          if (!msg || hiddenIds?.has(msg.id)) return null;
          return (
            <motion.div
              key={`msg-${msg.id}`}
              initial={false}
              animate={{
                x: r.x - r.size / 2,
                y: r.y - r.size / 2,
                width: r.size,
                height: r.size,
                rotate: fused ? 0 : r.rotation,
                scale: fused ? 1.14 : 1,
                opacity: fused ? 0 : 1,
              }}
              transition={fused ? { duration: 1.8, ease: [0.22, 1, 0.36, 1] } : SPRING}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                cursor: onSelect ? 'pointer' : undefined,
                filter: r.index < glowUpTo ? 'drop-shadow(0 0 14px rgba(246,227,158,.95)) brightness(1.12)' : undefined,
                transition: 'filter .6s ease',
              }}
              onClick={onSelect ? () => onSelect(msg) : undefined}
            >
              <PostIt
                color={msg.color}
                mensaje={showText ? msg.mensaje : ''}
                nombre={showText ? msg.nombre : ''}
                tape={r.size > 34}
                className="h-full w-full"
              />
            </motion.div>
          );
        })}
        {children}
      </motion.div>
    </div>
  );
}
