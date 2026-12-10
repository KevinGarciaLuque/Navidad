import { motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { COLOR_KEYS } from '../../lib/colors';
import { computeHeartLayout } from '../../lib/heart';
import { PostIt } from '../postit/PostIt';

const GESTOS = ['¡Felicidades!', 'Con amor', 'Sean felices', 'Te queremos', 'Bendiciones', '¡Vivan!', 'Un abrazo', 'Salud'];

/** Corazón decorativo del hero: los Post-it llegan flotando y se ensamblan. */
export function HeroHeart({ count = 44, className = '' }: { count?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(() => computeHeartLayout(count), [count]);
  const notes = useMemo(() => {
    if (!size.w) return [];
    const scale = Math.min(size.w / layout.bounds.width, size.h / layout.bounds.height) * 0.98;
    return layout.slots.map((s, i) => {
      const angle = (i * 137.5 * Math.PI) / 180;
      const dist = Math.max(size.w, size.h) * (0.9 + (i % 5) * 0.12);
      return {
        i,
        x: size.w / 2 + s.x * scale,
        y: size.h / 2 + s.y * scale,
        size: layout.cell * scale * 0.92,
        rot: s.rotation,
        color: COLOR_KEYS[(i * 3 + Math.floor(i / 7)) % COLOR_KEYS.length],
        fromX: Math.cos(angle) * dist,
        fromY: Math.sin(angle) * dist,
        // Algunas notas llevan una palabra breve, como gestos escritos a mano.
        word: i % 6 === 2 ? GESTOS[(i / 6) % GESTOS.length | 0] : '',
        float: 2.5 + ((i * 7) % 10) / 4,
      };
    });
  }, [layout, size]);

  return (
    <div ref={ref} className={`relative ${className}`} aria-hidden>
      {/* Halo cálido detrás del corazón */}
      <div className="absolute inset-[8%] rounded-full bg-[radial-gradient(circle,rgba(212,175,55,.22),rgba(141,37,53,.12)_45%,transparent_70%)] blur-2xl" />
      {notes.map((n) => (
        <motion.div
          key={n.i}
          className="absolute left-0 top-0"
          style={{ width: n.size, height: n.size }}
          initial={{ x: n.x - n.size / 2 + n.fromX, y: n.y - n.size / 2 + n.fromY, rotate: n.rot * 8, opacity: 0, scale: 1.6 }}
          animate={{ x: n.x - n.size / 2, y: n.y - n.size / 2, rotate: n.rot, opacity: 1, scale: 1 }}
          transition={{ duration: 2.2, delay: 0.25 + n.i * 0.035, ease: [0.22, 1, 0.36, 1] }}
        >
          <motion.div
            className="h-full w-full"
            animate={{ y: [0, -n.size * 0.06, 0] }}
            transition={{ duration: n.float, repeat: Infinity, ease: 'easeInOut', delay: 2.6 + (n.i % 9) * 0.2 }}
          >
            <PostIt color={n.color} mensaje={n.word} tape={n.size > 40} className="h-full w-full" />
          </motion.div>
        </motion.div>
      ))}
    </div>
  );
}
