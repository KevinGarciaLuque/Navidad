import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { detectTier } from '../../hooks/usePerformanceTier';
import { useHeartPath } from '../../hooks/useHeartPath';
import { CONTENT } from '../../lib/content';
import { sound } from '../../lib/sound';
import type { SlotRect } from '../heart/PostItHeart';

export type FinaleScene = 0 | 1 | 2 | 3 | 4 | 5;

interface Brand {
  titulo: string;
  encabezado: string;
}

interface Props {
  /** Muro de una invitación: las escenas hablan de los festejados en vez de la campaña navideña. */
  brand?: Brand | null;
  /** Duración total de la secuencia en ms (15 000 – 25 000 recomendado). */
  duration: number;
  /** Caja del corazón colectivo en la ventana y geometría de sus espacios. */
  heartBox: DOMRect | null;
  slots: SlotRect[];
  /** Avance de la iluminación (cantidad de notas encendidas) y fusión, controlados por el padre. */
  onGlow: (count: number) => void;
  onFuse: (fused: boolean) => void;
  onFinished: () => void;
}

// Inicio de cada escena como fracción de la duración total.
const AT = { s2: 0.07, fuse: 0.25, s3: 0.33, join: 0.5, s4: 0.56, s5: 0.77 };
const HOLD_AFTER_MS = 7000;
const HEART_D = 'M12 21.4 10.6 20C5.4 15.4 2 12.3 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.4 22 8.5c0 3.8-3.4 6.9-8.6 11.5L12 21.4z';

function burst(low: boolean, opts: confetti.Options = {}) {
  void confetti({
    particleCount: low ? 60 : 140,
    spread: 100,
    startVelocity: 45,
    ticks: 260,
    gravity: 0.8,
    scalar: 1.1,
    colors: ['#D4AF37', '#F6E39E', '#FFF8E7', '#B8902A', '#8D2535'],
    zIndex: 65,
    disableForReducedMotion: true,
    ...opts,
  });
}

/**
 * Secuencia final:
 *  1. El último mensaje — latido del corazón completo.
 *  2. La unión — las notas se iluminan una a una, hilos dorados las conectan y se funden.
 *  3. Los valores — dos mitades luminosas (Solidaridad / Humanismo) se acercan y se unen.
 *  4. El corazón unido — gran corazón dorado latiendo, confeti y frases.
 *  5. La reflexión final — texto de la presentación y Filipenses 2:4.
 */
export function CinematicFinale({ brand, duration, heartBox, slots, onGlow, onFuse, onFinished }: Props) {
  const [scene, setScene] = useState<FinaleScene>(1);
  const [joined, setJoined] = useState(false);
  const low = useMemo(() => detectTier() === 'low', []);
  const D = Math.max(12000, duration);
  const cbs = useRef({ onGlow, onFuse, onFinished });
  useEffect(() => {
    cbs.current = { onGlow, onFuse, onFinished };
  });
  const slotCount = slots.length;

  // Línea de tiempo
  useEffect(() => {
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    sound.playFinale();
    sound.play('latido');

    at(D * AT.s2, () => {
      setScene(2);
      sound.play('destello');
    });
    // Iluminación progresiva, una nota tras otra
    const glowStart = D * AT.s2 + 300;
    const glowSpan = D * (AT.fuse - AT.s2) - 600;
    const steps = Math.max(1, slotCount);
    for (let i = 1; i <= steps; i++) at(glowStart + (glowSpan * i) / steps, () => cbs.current.onGlow(i));
    at(D * AT.fuse, () => {
      cbs.current.onFuse(true);
      sound.play('campana');
    });
    at(D * AT.s3, () => setScene(3));
    at(D * AT.join, () => {
      setJoined(true);
      sound.play('union');
    });
    at(D * AT.s4, () => {
      setScene(4);
      sound.play('latido');
      burst(low, { origin: { x: 0.5, y: 0.45 } });
    });
    at(D * (AT.s4 + 0.07), () => {
      burst(low, { origin: { x: 0.15, y: 0.6 }, angle: 60 });
      burst(low, { origin: { x: 0.85, y: 0.6 }, angle: 120 });
    });
    at(D * AT.s5, () => {
      setScene(5);
      sound.play('campana');
    });
    at(D + HOLD_AFTER_MS, () => {
      sound.stopFinale(2500);
      cbs.current.onFinished();
    });
    return () => {
      timers.forEach(clearTimeout);
      confetti.reset();
    };
  }, [D, slotCount, low]);

  return (
    <div className="pointer-events-none fixed inset-0 z-50">
      {/* Franjas de cine */}
      <motion.div className="absolute inset-x-0 top-0 bg-black" initial={{ height: 0 }} animate={{ height: '7vh' }} transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }} />
      <motion.div className="absolute inset-x-0 bottom-0 bg-black" initial={{ height: 0 }} animate={{ height: '7vh' }} transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }} />

      {scene <= 2 && <UnionLayer heartBox={heartBox} slots={slots} scene={scene} glowMs={D * (AT.fuse - AT.s2)} fuseAt={D * (AT.fuse - AT.s2)} />}

      {/* Fondo oscuro desde la escena 3: los valores quedan solos en pantalla */}
      <AnimatePresence>
        {scene >= 3 && (
          <motion.div
            key="dark"
            className="absolute inset-0"
            style={{ background: 'radial-gradient(ellipse at center, rgba(18,56,43,.92), rgba(4,18,14,.97) 60%, #020806)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.4 }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {scene === 3 && <ValuesScene key="s3" joined={joined} labels={brand ? ['CARIÑO', 'ALEGRÍA'] : ['SOLIDARIDAD', 'HUMANISMO']} />}
        {scene === 4 && <UnitedScene key="s4" brand={brand} />}
        {scene === 5 && (brand ? <BrandScene key="s5" brand={brand} /> : <ReflectionScene key="s5" />)}
      </AnimatePresence>
    </div>
  );
}

/** Escena 2: hilos dorados entre los mensajes y silueta luminosa que los funde. */
function UnionLayer({ heartBox, slots, scene, glowMs, fuseAt }: { heartBox: DOMRect | null; slots: SlotRect[]; scene: FinaleScene; glowMs: number; fuseAt: number }) {
  const path = useHeartPath(200);
  if (!heartBox || !slots.length) return null;
  const pts = [...slots].sort((a, b) => a.index - b.index);
  const minX = Math.min(...pts.map((p) => p.x - p.size / 2));
  const maxX = Math.max(...pts.map((p) => p.x + p.size / 2));
  const minY = Math.min(...pts.map((p) => p.y - p.size / 2));
  const maxY = Math.max(...pts.map((p) => p.y + p.size / 2));
  const line = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const w = maxX - minX;
  const h = maxY - minY;
  const side = Math.max(w, h) * 1.08;

  return (
    <div className="absolute" style={{ left: heartBox.left, top: heartBox.top, width: heartBox.width, height: heartBox.height }}>
      {/* Latido inicial: resplandor */}
      <motion.div
        className="absolute rounded-full"
        style={{ left: minX - w * 0.2, top: minY - h * 0.2, width: w * 1.4, height: h * 1.4, background: 'radial-gradient(circle, rgba(246,227,158,.35), rgba(141,37,53,.18) 45%, transparent 70%)' }}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: [0, 1, 0.6, 1], scale: [0.8, 1.05, 0.98, 1.02] }}
        transition={{ duration: 1.4 }}
      />
      {scene === 2 && (
        <svg className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <filter id="goldGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <motion.polyline
            points={line}
            fill="none"
            stroke="#F6E39E"
            strokeWidth={1.6}
            strokeLinejoin="round"
            filter="url(#goldGlow)"
            initial={{ pathLength: 0, opacity: 0.9 }}
            animate={{ pathLength: 1, opacity: [0.9, 0.9, 0] }}
            transition={{ pathLength: { duration: glowMs / 1000, ease: 'easeInOut' }, opacity: { duration: (fuseAt + 1600) / 1000, times: [0, 0.8, 1] } }}
          />
          {pts.map((p, i) => (
            <motion.circle
              key={p.index}
              cx={p.x}
              cy={p.y}
              r={3}
              fill="#FFF3C4"
              filter="url(#goldGlow)"
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: [0, 1, 0.8], scale: [0, 1.6, 1] }}
              transition={{ delay: (glowMs / 1000) * (i / pts.length), duration: 0.7 }}
            />
          ))}
        </svg>
      )}
      {/* Fusión: la silueta luminosa reemplaza a las notas */}
      {scene === 2 && (
        <motion.svg
          viewBox="0 0 200 200"
          className="absolute overflow-visible"
          style={{ left: (minX + maxX) / 2 - side / 2, top: (minY + maxY) / 2 - side / 2, width: side, height: side }}
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: [0, 0, 1], scale: [0.94, 0.94, 1] }}
          transition={{ duration: (fuseAt + 1800) / 1000, times: [0, fuseAt / (fuseAt + 1800), 1] }}
        >
          <defs>
            <radialGradient id="fusedFill" cx="50%" cy="40%" r="65%">
              <stop offset="0%" stopColor="#FFF3C4" />
              <stop offset="40%" stopColor="#D4AF37" />
              <stop offset="100%" stopColor="#8D2535" />
            </radialGradient>
          </defs>
          <path d={path} fill="url(#fusedFill)" style={{ filter: 'drop-shadow(0 0 30px rgba(246,227,158,.8))' }} />
        </motion.svg>
      )}
    </div>
  );
}

/** Escena 3: dos mitades luminosas que se acercan y se unen. */
function ValuesScene({ joined, labels }: { joined: boolean; labels: string[] }) {
  const size = 'min(62vh, 44vw)';
  const half = (side: 'left' | 'right') => (
    <motion.div
      className="absolute left-1/2 top-1/2"
      style={{ width: size, height: size, marginLeft: `calc(${size} / -2)`, marginTop: `calc(${size} / -2)` }}
      initial={{ x: side === 'left' ? '-34vw' : '34vw', opacity: 0, rotate: side === 'left' ? -8 : 8 }}
      animate={{ x: joined ? 0 : side === 'left' ? '-16vw' : '16vw', opacity: 1, rotate: joined ? 0 : side === 'left' ? -4 : 4 }}
      transition={{ duration: joined ? 1.6 : 3.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <svg viewBox="0 0 24 22" className="h-full w-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={`half-${side}`} x1="0" y1="0" x2="1" y2="1">
            {side === 'left' ? (
              <>
                <stop offset="0%" stopColor="#E8707E" />
                <stop offset="100%" stopColor="#8D2535" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#FFF3C4" />
                <stop offset="100%" stopColor="#B8902A" />
              </>
            )}
          </linearGradient>
          <clipPath id={`clip-${side}`}>
            <rect x={side === 'left' ? 0 : 12} y="0" width="12" height="22" />
          </clipPath>
        </defs>
        <path
          d={HEART_D}
          fill={`url(#half-${side})`}
          clipPath={`url(#clip-${side})`}
          style={{ filter: `drop-shadow(0 0 1.2px ${side === 'left' ? 'rgba(232,112,126,.9)' : 'rgba(246,227,158,.9)'})` }}
        />
      </svg>
      <motion.p
        className="absolute top-[40%] w-1/2 text-center font-display text-[4.4vh] font-semibold tracking-[0.18em] text-ivory"
        style={{ left: side === 'left' ? '2%' : '48%', textShadow: '0 0 2vh rgba(0,0,0,.45)' }}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: joined ? 0 : 1, y: 0 }}
        transition={{ delay: joined ? 0 : 1.2, duration: 1 }}
      >
        {side === 'left' ? labels[0] : labels[1]}
      </motion.p>
    </motion.div>
  );

  return (
    <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.8 } }}>
      {half('left')}
      {half('right')}
      {/* Destello en el momento de la unión */}
      <AnimatePresence>
        {joined && (
          <motion.div
            className="absolute left-1/2 top-1/2 h-[90vh] w-[90vh] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(255,248,231,.85), rgba(246,227,158,.35) 30%, transparent 62%)' }}
            initial={{ opacity: 0, scale: 0.3 }}
            animate={{ opacity: [0, 1, 0], scale: [0.3, 1.1, 1.4] }}
            transition={{ duration: 2, delay: 1.2 }}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/** Escena 4: el gran corazón unido, latiendo, con frases. */
function UnitedScene({ brand }: { brand?: Brand | null }) {
  const sparkles = useMemo(
    () => Array.from({ length: 26 }, () => ({ x: Math.random() * 100, y: Math.random() * 100, d: 1.5 + Math.random() * 2.5, delay: Math.random() * 3 })),
    [],
  );
  return (
    <motion.div className="absolute inset-0 flex flex-col items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 1 } }}>
      {sparkles.map((s, i) => (
        <motion.span
          key={i}
          className="absolute h-[0.7vh] w-[0.7vh] rounded-full bg-gold-200"
          style={{ left: `${s.x}%`, top: `${s.y}%`, boxShadow: '0 0 1.2vh 0.3vh rgba(246,227,158,.8)' }}
          animate={{ opacity: [0, 1, 0], scale: [0.4, 1.2, 0.4] }}
          transition={{ duration: s.d, repeat: Infinity, delay: s.delay }}
        />
      ))}
      <motion.div
        className="relative h-[44vh] w-[44vh]"
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="absolute -inset-[30%] rounded-full bg-[radial-gradient(circle,rgba(246,227,158,.45),rgba(141,37,53,.25)_45%,transparent_70%)] blur-2xl" />
        <motion.svg
          viewBox="0 0 24 22"
          className="relative h-full w-full overflow-visible"
          animate={{ scale: [1, 1.07, 0.99, 1.04, 1] }}
          transition={{ duration: 1.3, repeat: Infinity, repeatDelay: 0.5 }}
          aria-hidden
        >
          <defs>
            <linearGradient id="united" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF3C4" />
              <stop offset="40%" stopColor="#D4AF37" />
              <stop offset="75%" stopColor="#B4404F" />
              <stop offset="100%" stopColor="#8D2535" />
            </linearGradient>
          </defs>
          <path d={HEART_D} fill="url(#united)" style={{ filter: 'drop-shadow(0 0 1.5px rgba(255,243,196,.9))' }} />
        </motion.svg>
      </motion.div>
      <motion.p
        className="text-gilded mt-[5vh] font-display text-[5.6vh] font-semibold tracking-[0.22em]"
        initial={{ opacity: 0, letterSpacing: '0.6em' }}
        animate={{ opacity: 1, letterSpacing: '0.22em' }}
        transition={{ delay: 0.8, duration: 1.6 }}
      >
        {brand ? brand.titulo.toUpperCase() : 'SOLIDARIDAD + HUMANISMO'}
      </motion.p>
      <motion.p className="mt-[2vh] font-display text-[4.4vh] italic text-ivory" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.8, duration: 1.2 }}>
        {brand ? 'Muchos deseos. Un solo corazón.' : 'Muchos gestos. Un solo corazón.'}
      </motion.p>
      <motion.p className="mt-[1.2vh] text-[2.6vh] text-gold-200/90" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.8, duration: 1.2 }}>
        {brand ? brand.encabezado : 'Esta Navidad, conectemos desde el corazón.'}
      </motion.p>
    </motion.div>
  );
}

/** Escena 5 de una invitación: agradecimiento. */
function BrandScene({ brand }: { brand: Brand }) {
  return (
    <motion.div className="absolute inset-0 flex flex-col items-center justify-center px-[12vw] text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.4 }}>
      <motion.p className="font-display text-[4.3vh] leading-snug text-ivory" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 1.4 }}>
        Gracias por llenar este corazón con sus buenos deseos.
      </motion.p>
      <motion.p className="text-gilded mt-[5vh] font-display text-[9vh] italic leading-tight" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6, duration: 1.6 }}>
        {brand.titulo}
      </motion.p>
    </motion.div>
  );
}

/** Escena 5: la reflexión final. */
function ReflectionScene() {
  return (
    <motion.div className="absolute inset-0 flex flex-col items-center justify-center px-[12vw] text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.4 }}>
      <motion.svg viewBox="0 0 24 22" className="mb-[4vh] h-[6vh] w-[6vh] text-gold" animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 1.6, repeat: Infinity }} aria-hidden>
        <path d={HEART_D} fill="currentColor" />
      </motion.svg>
      <motion.p className="font-display text-[4.3vh] leading-snug text-ivory" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 1.4 }}>
        La <span className="text-wine-400">Solidaridad</span> se demuestra cuando extendemos nuestra mano;
      </motion.p>
      <motion.p className="mt-[1vh] font-display text-[4.3vh] leading-snug text-ivory" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4, duration: 1.4 }}>
        el <span className="text-gold-200">Humanismo</span>, cuando lo hacemos reconociendo el valor de la persona que tenemos enfrente.
      </motion.p>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 3.2, duration: 1.6 }} className="mt-[6vh]">
        <span className="hairline-gold mx-auto block w-[30vh]" />
        <p className="mt-[3vh] font-display text-[3.4vh] italic text-ivory/90">{CONTENT.versiculo.texto}</p>
        <p className="mt-[1.4vh] text-[1.9vh] font-semibold uppercase tracking-[0.4em] text-gold">{CONTENT.versiculo.cita}</p>
      </motion.div>
      <motion.p className="absolute bottom-[10vh] text-[1.7vh] uppercase tracking-[0.35em] text-ivory/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 4.6, duration: 1.4 }}>
        {CONTENT.institucion} — {CONTENT.departamento}
      </motion.p>
    </motion.div>
  );
}
