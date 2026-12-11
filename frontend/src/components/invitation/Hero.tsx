import { ChevronDown } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { fileUrl, formatDate, type InvitationContent } from '../../lib/invitation';
import { Flourish, Particles } from './Decor';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Portada: mariposa en video (tema marfil) o foto del cliente, con el texto entrando palabra por palabra. */
export function Hero({ c, started }: { c: InvitationContent; started: boolean }) {
  const reduced = useReducedMotion();
  const fecha = formatDate(c.fecha);
  const butterfly = c.tema === 'mariposa' && !c.portada;
  const words = c.frase.split(' ').filter(Boolean);

  const enter = (delay: number) => ({
    initial: { opacity: 0, y: 18, filter: 'blur(8px)' },
    animate: started ? { opacity: 1, y: 0, filter: 'blur(0px)' } : {},
    transition: { duration: 1.2, delay, ease: EASE },
  });
  const after = 0.5 + words.length * 0.45;

  return (
    <header className="relative flex min-h-[100svh] flex-col items-center overflow-hidden text-center">
      {butterfly && (
        <div className="absolute inset-x-0 -top-[9svh] mx-auto aspect-[9/16] sm:top-0 h-[100svh] max-w-full [mask-image:linear-gradient(to_bottom,black_82%,transparent)]">
          {reduced ? (
            <img src="/media/mariposa.jpg" alt="" className="h-full w-full object-cover" />
          ) : (
            <video className="h-full w-full object-cover" src="/media/mariposa.mp4" poster="/media/mariposa.jpg" autoPlay loop muted playsInline />
          )}
        </div>
      )}
      <Particles theme={c.tema} />

      <div className={`relative flex w-full flex-1 flex-col items-center px-6 pb-16 ${butterfly ? 'justify-end pt-[55svh] sm:pt-[56svh]' : 'justify-center pt-12'}`}>
        {c.portada && (
          <motion.div {...enter(0.2)} className="mb-8 rounded-t-full rounded-b-3xl border border-(--line) p-2">
            <img src={fileUrl(c.portada)} alt={c.titulo} className="h-[38svh] w-[min(68vw,290px)] rounded-t-full rounded-b-2xl object-cover" />
          </motion.div>
        )}

        <p className="font-display text-xl uppercase leading-snug tracking-[0.1em] text-(--accent) sm:text-3xl sm:tracking-[0.12em]">
          {words.map((w, i) => (
            <motion.span key={`${w}-${i}`} className="mx-1 inline-block" {...enter(0.4 + i * 0.45)}>
              {w}
            </motion.span>
          ))}
        </p>
        <motion.p {...enter(after)} className="mt-4 text-[0.68rem] font-semibold uppercase tracking-[0.4em] text-(--soft)">
          {c.encabezado}
        </motion.p>
        <motion.h1 {...enter(after + 0.3)} className="mt-2 max-w-xl font-display text-5xl italic leading-[1.05] text-(--ink) sm:text-7xl">
          {c.titulo}
        </motion.h1>
        {fecha && (
          <motion.div {...enter(after + 0.7)} className="mt-4">
            <Flourish />
            <p className="mt-3 text-sm uppercase tracking-[0.25em] text-(--ink)">
              {fecha.dia} de {fecha.mes} · {fecha.anio}
            </p>
          </motion.div>
        )}
      </div>

      <motion.div
        className="absolute bottom-3 text-(--soft)"
        animate={{ y: [0, 8, 0], opacity: started ? 1 : 0 }}
        transition={{ y: { duration: 1.8, repeat: Infinity }, opacity: { delay: after + 1.4 } }}
        aria-hidden
      >
        <ChevronDown className="h-6 w-6" />
      </motion.div>
    </header>
  );
}
