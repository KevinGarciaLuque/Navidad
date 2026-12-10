import { motion } from 'motion/react';
import { useState } from 'react';
import { Particles } from './Decor';
import type { Theme } from '../../lib/invitation';

interface Props {
  titulo: string;
  encabezado: string;
  theme: Theme;
  /** Se llama en el mismo toque: el navegador solo permite iniciar la música así. */
  onTap: () => void;
  onOpened: () => void;
}

/** Sobre cerrado con sello de lacre. Al tocarlo se abre la solapa y sube la carta. */
export function Envelope({ titulo, encabezado, theme, onTap, onOpened }: Props) {
  const [opening, setOpening] = useState(false);
  const initials = titulo
    .split(/\s*(?:&| y )\s*/i)
    .map((p) => [...p.trim()][0] ?? '')
    .join(' · ')
    .toUpperCase();

  const open = () => {
    if (opening) return;
    setOpening(true);
    onTap();
    setTimeout(onOpened, 2100);
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-(--bg) px-6"
      exit={{ opacity: 0, scale: 1.08 }}
      transition={{ duration: 0.9 }}
    >
      <Particles theme={theme} />
      <motion.p
        className="relative mb-16 text-center text-xs font-semibold uppercase tracking-[0.35em] text-(--soft)"
        animate={{ opacity: opening ? 0 : 1 }}
      >
        {encabezado}
      </motion.p>

      <motion.button
        type="button"
        onClick={open}
        aria-label="Abrir la invitación"
        className="relative aspect-[3/2] w-[min(84vw,360px)] cursor-pointer [perspective:900px]"
        initial={{ y: 40, opacity: 0 }}
        animate={opening ? { y: 40, opacity: 1 } : { y: [0, -8, 0], opacity: 1 }}
        transition={opening ? { duration: 0.8, delay: 0.5 } : { y: { duration: 4, repeat: Infinity, ease: 'easeInOut' }, opacity: { duration: 1 } }}
      >
        {/* Fondo del sobre */}
        <span className="absolute inset-0 rounded-md bg-[color-mix(in_oklab,var(--accent)_82%,black)] shadow-[0_30px_50px_-20px_rgba(0,0,0,.45)]" />
        {/* Carta */}
        <motion.span
          className="absolute inset-x-[6%] top-[8%] flex h-[86%] flex-col items-center justify-start rounded-sm bg-(--card) pt-6 shadow-md"
          animate={{ y: opening ? '-62%' : 0 }}
          transition={{ duration: 1.1, delay: 0.7, ease: [0.22, 1, 0.36, 1] }}
          style={{ zIndex: 2 }}
        >
          <span className="text-[0.6rem] uppercase tracking-[0.3em] text-(--soft)">Para ti</span>
          <span className="mt-2 px-3 text-center font-display text-2xl italic leading-tight text-(--ink)">{titulo}</span>
        </motion.span>
        {/* Bolsillo delantero */}
        <span
          className="absolute inset-0 rounded-md bg-(--accent)"
          style={{ zIndex: 3, clipPath: 'polygon(0 0, 50% 55%, 100% 0, 100% 100%, 0 100%)' }}
        />
        <span
          className="absolute inset-0 rounded-md bg-white/10"
          style={{ zIndex: 3, clipPath: 'polygon(0 100%, 50% 48%, 100% 100%)' }}
        />
        {/* Solapa */}
        <motion.span
          className="absolute inset-x-0 top-0 h-[60%] origin-top bg-[color-mix(in_oklab,var(--accent)_90%,white)] drop-shadow-md"
          style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }}
          initial={{ zIndex: 4 }}
          animate={opening ? { rotateX: 180, zIndex: 1 } : { rotateX: 0, zIndex: 4 }}
          transition={{ rotateX: { duration: 0.8, ease: 'easeInOut' }, zIndex: { delay: 0.4 } }}
        />
        {/* Sello de lacre */}
        <motion.span
          className="absolute left-1/2 top-[56%] flex h-16 w-16 items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#f6e39e,#c9a13a_55%,#8f6d1c)] font-display text-sm font-semibold text-[#4a3509] shadow-lg ring-4 ring-[#c9a13a]/40"
          style={{ zIndex: 5, x: '-50%', y: '-50%' }}
          animate={opening ? { scale: 1.6, opacity: 0 } : { scale: [1, 1.08, 1], opacity: 1 }}
          transition={opening ? { duration: 0.5 } : { duration: 1.8, repeat: Infinity }}
        >
          {initials}
        </motion.span>
      </motion.button>

      <motion.p
        className="relative mt-12 text-sm text-(--ink)"
        animate={{ opacity: opening ? 0 : [0.45, 1, 0.45] }}
        transition={opening ? { duration: 0.3 } : { duration: 2.2, repeat: Infinity }}
      >
        Toca el sobre para abrirlo
      </motion.p>
    </motion.div>
  );
}
