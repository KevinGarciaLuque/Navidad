import { Check, Heart, LoaderCircle, Minus, Plus, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { formatDate, invitationApi, type InvitationContent, type Rsvp } from '../../lib/invitation';
import { uuid } from '../../lib/uuid';
import { buttonClass, cardClass, outlineClass } from './Sections';

export const fieldClass =
  'w-full rounded-2xl border border-(--line)/60 bg-white/70 px-4 py-3 text-base text-[#2a2320] placeholder:text-[#2a2320]/40 focus:border-(--accent) focus:outline-none';

function load(slug: string): { saved: boolean; data: Rsvp } {
  try {
    const s = JSON.parse(localStorage.getItem(`inv:rsvp:${slug}`) ?? 'null') as Rsvp | null;
    if (s?.identificadorEnvio) return { saved: true, data: s };
  } catch {
    /* dato dañado: se ignora */
  }
  return { saved: false, data: { nombre: '', asistira: true, acompanantes: 0, nota: '', identificadorEnvio: uuid() } };
}

export function RsvpForm({ slug, config, preview }: { slug: string; config: InvitationContent['confirmacion']; preview?: boolean }) {
  const [initial] = useState(() => load(slug));
  const [data, setData] = useState(initial.data);
  const [done, setDone] = useState(initial.saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (p: Partial<Rsvp>) => setData((d) => ({ ...d, ...p }));
  const limit = formatDate(config.fechaLimite ? `${config.fechaLimite}T12:00` : '');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (preview) return setError('Esto es una vista previa: aquí no se guardan respuestas.');
    if (data.nombre.trim().length < 3) return setError('Escribe tu nombre completo.');
    setBusy(true);
    setError(null);
    try {
      await invitationApi.rsvp(slug, data);
      localStorage.setItem(`inv:rsvp:${slug}`, JSON.stringify(data));
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={cardClass} role="status">
        <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 1.2, repeat: 2 }}>
          <Heart className="mx-auto h-10 w-10 fill-current text-(--accent)" />
        </motion.div>
        <p className="mt-3 font-display text-3xl text-(--ink)">{data.asistira ? '¡Nos vemos pronto!' : 'Gracias por avisarnos'}</p>
        <p className="mt-2 text-sm text-(--soft)">
          {data.asistira
            ? `Confirmaste ${1 + data.acompanantes} ${data.acompanantes ? 'personas' : 'persona'}.`
            : 'Te vamos a extrañar.'}
        </p>
        <button type="button" onClick={() => setDone(false)} className="mt-4 text-sm text-(--soft) underline underline-offset-4">
          Cambiar mi respuesta
        </button>
      </motion.div>
    );
  }

  return (
    <form onSubmit={submit} className={`${cardClass} space-y-4 text-left`} noValidate>
      {limit && <p className="text-center text-sm text-(--soft)">Confirma antes del {limit.dia} de {limit.mes}.</p>}
      <input className={fieldClass} value={data.nombre} onChange={(e) => set({ nombre: e.target.value })} placeholder="Tu nombre completo" aria-label="Tu nombre completo" maxLength={100} autoComplete="name" />
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => set({ asistira: true })} aria-pressed={data.asistira} className={data.asistira ? buttonClass : outlineClass}>
          <Check className="h-4 w-4" /> Sí, asistiré
        </button>
        <button type="button" onClick={() => set({ asistira: false })} aria-pressed={!data.asistira} className={!data.asistira ? buttonClass : outlineClass}>
          <X className="h-4 w-4" /> No podré
        </button>
      </div>
      {data.asistira && config.maxAcompanantes > 0 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-(--ink)">¿Cuántos acompañantes?</span>
          <span className="flex items-center gap-3">
            <button type="button" className={`${outlineClass} h-9 w-9 !p-0`} onClick={() => set({ acompanantes: Math.max(0, data.acompanantes - 1) })} aria-label="Quitar acompañante">
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-6 text-center text-lg font-semibold text-(--ink)">{data.acompanantes}</span>
            <button type="button" className={`${outlineClass} h-9 w-9 !p-0`} onClick={() => set({ acompanantes: Math.min(config.maxAcompanantes, data.acompanantes + 1) })} aria-label="Agregar acompañante">
              <Plus className="h-4 w-4" />
            </button>
          </span>
        </div>
      )}
      <textarea className={`${fieldClass} resize-none`} rows={2} value={data.nota} onChange={(e) => set({ nota: e.target.value })} placeholder="Nota para los anfitriones (alergias, nombres de acompañantes…)" aria-label="Nota" maxLength={300} />
      {error && <p role="alert" className="text-sm font-semibold text-(--accent)">{error}</p>}
      <button type="submit" disabled={busy} className={`${buttonClass} w-full`}>
        {busy && <LoaderCircle className="h-4 w-4 animate-spin" />} Enviar confirmación
      </button>
    </form>
  );
}
