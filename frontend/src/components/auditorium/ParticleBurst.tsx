import { motion } from 'motion/react';
import { useMemo } from 'react';

interface Props {
  x: number;
  y: number;
  /** Radio aproximado de la explosión en píxeles. */
  radius: number;
  count?: number;
}

/** Destello de partículas doradas al aterrizar un Post-it. */
export function ParticleBurst({ x, y, radius, count = 18 }: Props) {
  const parts = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const d = radius * (0.7 + Math.random() * 0.9);
        return { dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: 3 + Math.random() * 5, delay: Math.random() * 0.12 };
      }),
    [count, radius],
  );
  return (
    <div className="pointer-events-none fixed left-0 top-0 z-40" style={{ transform: `translate(${x}px, ${y}px)` }} aria-hidden>
      <motion.span
        className="absolute rounded-full border-2 border-gold-200"
        style={{ left: -radius * 0.5, top: -radius * 0.5, width: radius, height: radius }}
        initial={{ scale: 0.4, opacity: 0.9 }}
        animate={{ scale: 2.4, opacity: 0 }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      />
      {parts.map((p, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{
            width: p.s,
            height: p.s,
            left: -p.s / 2,
            top: -p.s / 2,
            background: 'radial-gradient(circle, #fff7d6, #d4af37 60%, transparent 70%)',
            boxShadow: '0 0 10px 2px rgba(246,227,158,.8)',
          }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: p.dx, y: p.dy, opacity: 0, scale: 0.3 }}
          transition={{ duration: 1.1, delay: p.delay, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </div>
  );
}
