import { motion, useReducedMotion } from 'motion/react';
import { useMemo } from 'react';
import type { Theme } from '../../lib/invitation';

/** Secuencia pseudoaleatoria estable: la decoración no salta en cada render. */
function seeded(i: number, salt: number) {
  const x = Math.sin(i * 91.7 + salt * 47.3) * 10000;
  return x - Math.floor(x);
}

const FALLING: Record<Theme, { colors: string[]; radius: string; ratio: number; count: number }> = {
  mariposa: { colors: ['#e9b6bd', '#f3d3d3', '#d9b86f'], radius: '80% 0 70% 30%', ratio: 0.75, count: 10 },
  rosa: { colors: ['#efa9ba', '#f7c9d2', '#e0b07a'], radius: '80% 0 70% 30%', ratio: 0.75, count: 18 },
  noche: { colors: ['#f6e39e', '#ffffff', '#d9b552'], radius: '50%', ratio: 1, count: 34 },
  jardin: { colors: ['#8fae7c', '#b7cc9c', '#6f9468'], radius: '100% 0 100% 0', ratio: 0.55, count: 14 },
  fiesta: { colors: ['#e0563f', '#f0a83c', '#6d4bd1', '#2fa8a0'], radius: '3px', ratio: 0.45, count: 26 },
};

/** Pétalos, hojas, estrellas o confeti según el tema. */
export function Particles({ theme }: { theme: Theme }) {
  const reduced = useReducedMotion();
  const style = FALLING[theme];
  const items = useMemo(
    () =>
      Array.from({ length: style.count }, (_, i) => ({
        left: seeded(i, 1) * 100,
        top: seeded(i, 2) * 100,
        size: 6 + seeded(i, 3) * 9,
        delay: seeded(i, 4) * 9,
        duration: 9 + seeded(i, 5) * 9,
        drift: (seeded(i, 6) - 0.5) * 90,
        color: style.colors[i % style.colors.length],
      })),
    [style],
  );
  if (reduced) return null;
  const stars = theme === 'noche';
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {items.map((p, i) => (
        <motion.span
          key={i}
          className="absolute block"
          style={{
            left: `${p.left}%`,
            top: stars ? `${p.top}%` : '-5%',
            width: stars ? p.size / 3 : p.size,
            height: (stars ? p.size / 3 : p.size) * style.ratio,
            background: p.color,
            borderRadius: style.radius,
            boxShadow: stars ? `0 0 8px ${p.color}` : undefined,
          }}
          animate={
            stars
              ? { opacity: [0.1, 1, 0.1], scale: [0.7, 1.2, 0.7] }
              : { y: ['0vh', '110vh'], x: [0, p.drift, -p.drift / 2], rotate: [0, 360], opacity: [0, 0.9, 0.9, 0] }
          }
          transition={{ duration: stars ? p.duration / 3 : p.duration, delay: p.delay, repeat: Infinity, ease: stars ? 'easeInOut' : 'linear' }}
        />
      ))}
    </div>
  );
}

/** Divisor ornamental con el color del tema. */
export function Flourish({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 ${className}`} aria-hidden>
      <motion.span className="h-px w-16 origin-right bg-(--line)" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.2 }} />
      <span className="h-1.5 w-1.5 rotate-45 bg-(--line)" />
      <motion.span className="h-px w-16 origin-left bg-(--line)" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 1.2 }} />
    </div>
  );
}
