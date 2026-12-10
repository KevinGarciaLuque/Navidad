import { LoaderCircle, Send } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { useEventChannel } from '../../hooks/useEventChannel';
import { publicApi } from '../../lib/api';
import { COLOR_KEYS, POSTIT_COLORS, type PostitColor } from '../../lib/colors';
import type { PublicMessage, SubmitResult } from '../../lib/types';
import { uuid, visibleLength } from '../../lib/uuid';
import { cardEvent } from '../../lib/wishCard';
import { PostItHeart } from '../heart/PostItHeart';
import { PostIt } from '../postit/PostIt';
import { WishCard } from '../postit/WishCard';
import { Reveal } from '../ui/Reveal';
import { fieldClass } from './RsvpForm';
import { buttonClass, cardClass, outlineClass } from './Sections';

/** Muro de buenos deseos: cada Post-it ocupa un espacio del corazón, en vivo. */
export function WishWall({ codigo, pregunta, preview }: { codigo: string; pregunta: string; preview?: boolean }) {
  const { state } = useEventChannel(codigo, 'participante');
  const [nombre, setNombre] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [color, setColor] = useState<PostitColor>('rosa');
  const [envio, setEnvio] = useState(uuid);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<SubmitResult | null>(null);
  const [reading, setReading] = useState<PublicMessage | null>(null);

  const max = state?.config.maxCaracteres ?? 160;
  const colores = (state?.config.colores ?? COLOR_KEYS) as PostitColor[];
  const chosen = colores.includes(color) ? color : colores[0];
  const length = visibleLength(mensaje.trim());
  const open = !state || state.event.estado === 'activo';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (preview) return setError('Esto es una vista previa: aquí no se envían mensajes.');
    if (nombre.trim().length < 3) return setError('Escribe tu nombre.');
    if (length < 3 || length > max) return setError(length > max ? `Máximo ${max} caracteres.` : 'Escribe tu mensaje.');
    setBusy(true);
    setError(null);
    try {
      const r = await publicApi.submit(codigo, { nombre: nombre.trim(), mensaje: mensaje.trim(), color: chosen, identificadorEnvio: envio });
      setSent(r);
      setMensaje('');
      setEnvio(uuid());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <Reveal>
        <p className="font-display text-2xl italic text-(--accent)">{pregunta}</p>
      </Reveal>

      <Reveal>
        <div className="rounded-3xl bg-[radial-gradient(ellipse_at_center,color-mix(in_oklab,var(--accent)_55%,#1a0d10),#1a0d10)] p-3">
          <div className="relative aspect-square w-full">
            {state && (
              <PostItHeart capacity={state.event.capacidad} messages={state.messages} showText={false} onSelect={setReading} />
            )}
          </div>
          <p className="pb-2 text-sm text-white/80">
            {state?.stats.aprobados
              ? `${state.stats.aprobados} ${state.stats.aprobados === 1 ? 'buen deseo' : 'buenos deseos'} · toca una nota para leerla`
              : 'Sé el primero en dejar tu mensaje'}
          </p>
        </div>
      </Reveal>

      {sent ? (
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={cardClass} role="status">
          <p className="font-display text-3xl text-(--ink)">¡Gracias por tu mensaje!</p>
          <p className="mt-2 text-sm text-(--soft)">
            {sent.estado === 'pendiente' ? 'Aparecerá en el corazón cuando los anfitriones lo aprueben.' : 'Tu Post-it ya forma parte del corazón.'}
          </p>
          {state && (
            <div className="mt-5 text-(--soft)">
              <WishCard note={sent.message} event={cardEvent(state.invitacion, state.event.nombre)} primaryClass={buttonClass} secondaryClass={outlineClass} />
            </div>
          )}
          <button type="button" onClick={() => setSent(null)} className="mt-4 text-sm text-(--soft) underline underline-offset-4">
            Escribir otro
          </button>
        </motion.div>
      ) : !open ? (
        <p className={`${cardClass} text-(--soft)`}>El muro no está recibiendo mensajes en este momento.</p>
      ) : (
        <form onSubmit={submit} className={`${cardClass} space-y-4 text-left`} noValidate>
          <input className={fieldClass} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Tu nombre" aria-label="Tu nombre" maxLength={100} autoComplete="name" />
          <div>
            <textarea className={`${fieldClass} resize-none`} rows={3} value={mensaje} onChange={(e) => setMensaje(e.target.value)} placeholder="Escribe tus buenos deseos…" aria-label="Tu mensaje" />
            <p className={`text-right text-xs ${length > max ? 'font-semibold text-(--accent)' : 'text-(--soft)'}`}>{length}/{max}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3" role="radiogroup" aria-label="Color del Post-it">
            {colores.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={chosen === c}
                aria-label={POSTIT_COLORS[c].nombre}
                onClick={() => setColor(c)}
                className={`h-9 w-9 rounded-[3px_3px_4px_11px] shadow transition ${chosen === c ? 'scale-115 ring-2 ring-(--accent) ring-offset-2' : ''}`}
                style={{ background: POSTIT_COLORS[c].hex }}
              />
            ))}
          </div>
          {mensaje.trim() && <PostIt color={chosen} mensaje={mensaje} nombre={nombre} className="mx-auto w-52 -rotate-2" />}
          {error && <p role="alert" className="text-sm font-semibold text-(--accent)">{error}</p>}
          <button type="submit" disabled={busy} className={`${buttonClass} w-full`}>
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Pegar mi Post-it en el corazón
          </button>
        </form>
      )}

      <AnimatePresence>
        {reading && (
          <motion.div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setReading(null)}>
            <motion.div initial={{ scale: 0.6, rotate: -6 }} animate={{ scale: 1, rotate: -2 }} exit={{ scale: 0.6 }} className="w-[min(80vw,340px)]">
              <PostIt color={reading.color} mensaje={reading.mensaje} nombre={reading.nombre} className="w-full" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
