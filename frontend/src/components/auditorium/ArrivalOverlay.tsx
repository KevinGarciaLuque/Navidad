import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { Arrival } from '../../hooks/useArrivalQueue';
import { PostIt } from '../postit/PostIt';
import { ParticleBurst } from './ParticleBurst';

export interface ViewportSlot {
  x: number;
  y: number;
  size: number;
  rotation: number;
}

interface Props {
  arrival: Arrival | null;
  /** Posición del espacio destino en coordenadas de la ventana. */
  target: ViewportSlot | null;
}

function useViewport() {
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return vp;
}

/**
 * Llegada cinematográfica de un mensaje:
 * aparece en primer plano con giro 3D, se lee completo, vuela en arco a su espacio y aterriza.
 */
export function ArrivalOverlay({ arrival, target }: Props) {
  const vp = useViewport();
  const big = Math.min(vp.h * 0.5, vp.w * 0.32);
  const phase = arrival?.phase;

  const cx = vp.w / 2;
  const cy = vp.h / 2;
  const tx = target ? target.x - cx : 0;
  const ty = target ? target.y - cy : vp.h * 0.6;
  const scaleTo = target ? target.size / big : 0.1;

  return (
    <>
      {/* Velo que oscurece el fondo mientras se lee el mensaje */}
      <AnimatePresence>
        {arrival && phase === 'spotlight' && (
          <motion.div
            key={`veil-${arrival.message.id}`}
            className="pointer-events-none fixed inset-0 z-30"
            style={{ background: 'radial-gradient(ellipse at center, rgba(4,18,14,.35), rgba(2,8,6,.82) 70%)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: arrival.flight / 1600 } }}
            transition={{ duration: 0.8 }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {arrival && phase !== 'landed' && (
          <motion.div
            key={`note-${arrival.message.id}`}
            className="pointer-events-none fixed z-40"
            style={{ left: cx - big / 2, top: cy - big / 2, width: big, height: big, perspective: 1400 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
          >
            {/* Halo dorado y rayos de luz */}
            <motion.div
              className="absolute -inset-[45%] rounded-full"
              style={{ background: 'radial-gradient(circle, rgba(246,227,158,.38), rgba(212,175,55,.12) 40%, transparent 68%)' }}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={phase === 'spotlight' ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
              transition={{ duration: phase === 'spotlight' ? 1.2 : 0.6 }}
            />
            <motion.div
              className="absolute -inset-[70%]"
              style={{
                background: 'conic-gradient(from 0deg, transparent 0 8%, rgba(246,227,158,.10) 10%, transparent 13% 30%, rgba(246,227,158,.08) 33%, transparent 36% 55%, rgba(246,227,158,.10) 58%, transparent 61% 80%, rgba(246,227,158,.08) 83%, transparent 86%)',
                maskImage: 'radial-gradient(circle, black 20%, transparent 65%)',
                WebkitMaskImage: 'radial-gradient(circle, black 20%, transparent 65%)',
              }}
              initial={{ opacity: 0, rotate: 0 }}
              animate={phase === 'spotlight' ? { opacity: 1, rotate: 40 } : { opacity: 0 }}
              transition={{ duration: phase === 'spotlight' ? (arrival.entry + arrival.hold) / 1000 : 0.4, ease: 'linear' }}
            />

            <motion.p
              className="absolute -top-[16%] left-1/2 w-[160%] -translate-x-1/2 text-center text-[1.9vh] font-semibold uppercase tracking-[0.4em] text-gold-200"
              initial={{ opacity: 0, y: 10 }}
              animate={phase === 'spotlight' ? { opacity: 1, y: 0 } : { opacity: 0 }}
              transition={{ delay: phase === 'spotlight' ? 0.5 : 0, duration: 0.6 }}
            >
              Un nuevo corazón se conecta
            </motion.p>

            <motion.div
              className="h-full w-full"
              style={{ transformStyle: 'preserve-3d' }}
              initial={{ opacity: 0, scale: 0.15, rotateY: -80, rotateX: 28, z: -600, y: vp.h * 0.25 }}
              animate={
                phase === 'spotlight'
                  ? { opacity: 1, scale: 1, rotateY: 0, rotateX: 0, z: 0, y: 0, x: 0, rotate: -2 }
                  : {
                      x: [0, tx * 0.45, tx],
                      y: [0, Math.min(ty, 0) - vp.h * 0.12, ty],
                      scale: [1, Math.max(scaleTo * 1.8, 0.35), scaleTo],
                      rotate: [-2, 8, target?.rotation ?? 0],
                      rotateY: 0,
                      rotateX: 0,
                      z: 0,
                      opacity: 1,
                    }
              }
              transition={
                phase === 'spotlight'
                  ? { duration: arrival.entry / 1000, ease: [0.16, 1, 0.3, 1] }
                  : { duration: arrival.flight / 1000, ease: [0.45, 0, 0.2, 1], times: [0, 0.45, 1] }
              }
            >
              <motion.div
                className="h-full w-full"
                animate={phase === 'spotlight' ? { y: [0, -big * 0.02, 0] } : { y: 0 }}
                transition={{ duration: 3, repeat: phase === 'spotlight' ? Infinity : 0, ease: 'easeInOut' }}
              >
                <PostIt
                  color={arrival.message.color}
                  mensaje={arrival.message.mensaje}
                  nombre={arrival.message.nombre}
                  className="h-full w-full shadow-[0_40px_90px_-20px_rgba(0,0,0,.8)]"
                />
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {arrival && phase === 'landed' && target && (
        <ParticleBurst key={`burst-${arrival.message.id}`} x={target.x} y={target.y} radius={target.size * 1.1} count={arrival.fast ? 10 : 18} />
      )}
    </>
  );
}
