import confetti from 'canvas-confetti';
import { PenLine } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { detectTier } from '../../hooks/usePerformanceTier';
import { useHeartPath } from '../../hooks/useHeartPath';
import type { SubmitResult } from '../../lib/types';
import type { CardEvent } from '../../lib/wishCard';
import { PostIt } from '../postit/PostIt';
import { WishCard } from '../postit/WishCard';

interface Props {
  result: SubmitResult;
  moderation: boolean;
  onWriteAnother: () => void;
  card: CardEvent;
}

export function SubmitConfirmation({ result, moderation, onWriteAnother, card }: Props) {
  const path = useHeartPath(200);
  const pending = result.estado === 'pendiente';

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const low = detectTier() === 'low';
    const t = setTimeout(() => {
      confetti({
        particleCount: low ? 40 : 90,
        spread: 75,
        startVelocity: 32,
        origin: { y: 0.42 },
        colors: ['#D4AF37', '#F6E39E', '#FFF8E7', '#8D2535'],
        shapes: ['circle', 'square'],
        scalar: 0.85,
        disableForReducedMotion: true,
      });
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
      className="mt-8 flex flex-col items-center text-center"
      aria-live="polite"
    >
      <div className="relative h-64 w-64">
        {/* Resplandor */}
        <motion.div
          className="absolute inset-4 rounded-full bg-[radial-gradient(circle,rgba(212,175,55,.45),rgba(141,37,53,.2)_50%,transparent_70%)] blur-2xl"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 1.1, duration: 1.2 }}
        />
        <motion.svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <defs>
            <linearGradient id="okHeart" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F6E39E" />
              <stop offset="45%" stopColor="#D4AF37" />
              <stop offset="100%" stopColor="#8D2535" />
            </linearGradient>
          </defs>
          {/* 1. El trazo se dibuja */}
          <motion.path
            d={path}
            fill="none"
            stroke="#D4AF37"
            strokeWidth="2.5"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.2, ease: 'easeInOut' }}
          />
          {/* 3. El corazón se llena y late */}
          <motion.path
            d={path}
            fill="url(#okHeart)"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: [0, 1, 1, 1], scale: [0.85, 1.06, 0.98, 1.03] }}
            transition={{ delay: 1.35, duration: 1.3, times: [0, 0.4, 0.7, 1] }}
            style={{ transformOrigin: '100px 100px' }}
          />
        </motion.svg>
        {/* 2. El Post-it del participante vuela al corazón */}
        <motion.div
          className="absolute left-1/2 top-1/2 w-24"
          initial={{ x: '-50%', y: 120, opacity: 0, rotate: -12, scale: 1.4 }}
          animate={{ x: '-50%', y: ['120%', '-70%', '-58%'], opacity: [0, 1, 1], rotate: [-12, 4, -3], scale: [1.4, 1, 0.92] }}
          transition={{ duration: 1.4, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <PostIt color={result.message.color} mensaje={result.message.mensaje} tape className="w-full" />
        </motion.div>
      </div>

      <motion.h2
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.9, duration: 0.9 }}
        className="mt-6 font-display text-4xl leading-tight sm:text-5xl"
      >
        ¡Gracias por tu mensaje!
      </motion.h2>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2.3, duration: 0.9 }}
        className="mt-4 text-lg italic text-gold-200"
      >
        Tus buenos deseos ya son parte de esta celebración.
      </motion.p>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.7 }} className="mt-6 max-w-sm text-sm text-ivory/65">
        {pending && moderation
          ? 'Tu mensaje fue recibido y aparecerá en el corazón en unos instantes.'
          : 'Tu Post-it ya forma parte del corazón colectivo.'}
      </motion.p>
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3, duration: 0.8 }} className="mt-8">
        <WishCard
          note={result.message}
          event={card}
          primaryClass="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 text-sm font-semibold text-forest shadow-lg transition hover:brightness-110 active:scale-95"
          secondaryClass="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-ivory ring-1 ring-gold/50 transition hover:bg-ivory/10"
        />
      </motion.div>
      <motion.button
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 3.4 }}
        onClick={onWriteAnother}
        className="mt-10 inline-flex items-center gap-2 text-xs text-ivory/45 underline-offset-4 hover:text-ivory/80 hover:underline"
      >
        <PenLine className="h-3.5 w-3.5" /> ¿Este dispositivo es compartido? Escribir otro mensaje
      </motion.button>
    </motion.section>
  );
}
