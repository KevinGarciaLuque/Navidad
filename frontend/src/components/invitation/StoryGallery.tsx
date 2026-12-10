import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { fileUrl } from '../../lib/invitation';
import { Reveal } from '../ui/Reveal';

const STORY_MS = 5000;

/** Mosaico de fotos que se abre a pantalla completa, avanzando como las historias de Instagram. */
export function StoryGallery({ fotos }: { fotos: string[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {fotos.map((id, i) => (
          <Reveal key={id} delay={(i % 3) * 0.1} className={i === 0 && fotos.length > 2 ? 'col-span-2 row-span-2' : ''}>
            <button type="button" onClick={() => setOpen(i)} className="block h-full w-full overflow-hidden rounded-2xl" aria-label={`Ver foto ${i + 1}`}>
              <img src={fileUrl(id)} alt="" loading="lazy" className="aspect-square h-full w-full object-cover transition duration-700 hover:scale-105" />
            </button>
          </Reveal>
        ))}
      </div>
      <AnimatePresence>{open !== null && <Story fotos={fotos} start={open} onClose={() => setOpen(null)} />}</AnimatePresence>
    </>
  );
}

function Story({ fotos, start, onClose }: { fotos: string[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const next = useCallback(() => (i + 1 < fotos.length ? setI(i + 1) : onClose()), [i, fotos.length, onClose]);
  const prev = () => setI((x) => Math.max(0, x - 1));

  useEffect(() => {
    const t = setTimeout(next, STORY_MS);
    return () => clearTimeout(t);
  }, [next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, onClose]);

  return (
    <motion.div className="fixed inset-0 z-[60] flex items-center justify-center bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true">
      <div className="relative h-full w-full max-w-md">
        <AnimatePresence initial={false}>
          <motion.img
            key={fotos[i]}
            src={fileUrl(fotos[i])}
            alt={`Foto ${i + 1} de ${fotos.length}`}
            className="absolute inset-0 h-full w-full object-contain"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
          />
        </AnimatePresence>
        <div className="absolute inset-x-3 top-3 flex gap-1">
          {fotos.map((id, n) => (
            <span key={id} className="h-0.5 flex-1 overflow-hidden rounded bg-white/30">
              {n < i && <span className="block h-full bg-white" />}
              {n === i && <motion.span key={i} className="block h-full bg-white" initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: STORY_MS / 1000, ease: 'linear' }} />}
            </span>
          ))}
        </div>
        <button type="button" onClick={prev} className="absolute bottom-0 left-0 top-14 w-1/3" aria-label="Foto anterior" />
        <button type="button" onClick={next} className="absolute bottom-0 right-0 top-14 w-2/3" aria-label="Foto siguiente" />
        <button type="button" onClick={onClose} className="absolute right-3 top-7 rounded-full bg-black/40 p-2 text-white" aria-label="Cerrar">
          <X className="h-5 w-5" />
        </button>
      </div>
    </motion.div>
  );
}
