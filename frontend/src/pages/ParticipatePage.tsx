import { Check, LoaderCircle, PauseCircle, Send, ShieldAlert, TriangleAlert, Wifi, WifiOff } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { ChristmasBackdrop } from '../components/ambient/ChristmasBackdrop';
import { PineBranch } from '../components/ambient/PineBranch';
import { BrandLine, HospitalLogo } from '../components/brand/Brand';
import { PostIt } from '../components/postit/PostIt';
import { Button } from '../components/ui/Button';
import { SubmitConfirmation } from '../components/participate/SubmitConfirmation';
import { useEventChannel } from '../hooks/useEventChannel';
import { ApiError, publicApi } from '../lib/api';
import { COLOR_KEYS, POSTIT_COLORS, type PostitColor } from '../lib/colors';
import { CONTENT } from '../lib/content';
import type { EventState, SubmitResult } from '../lib/types';
import { uuid, visibleLength } from '../lib/uuid';

interface Draft {
  nombre: string;
  mensaje: string;
  color: PostitColor | '';
  /** Se conserva entre reintentos para que el servidor reconozca el mismo envío. */
  identificadorEnvio: string;
}

const draftKey = (c: string) => `ccc:borrador:${c}`;
const sentKey = (c: string) => `ccc:enviado:${c}`;
const NAME_KEY = 'ccc:nombre';

function loadDraft(codigo: string): Draft {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(codigo)) ?? 'null') as Draft | null;
    if (saved?.identificadorEnvio) return saved;
  } catch {
    /* borrador dañado: se ignora */
  }
  return { nombre: localStorage.getItem(NAME_KEY) ?? '', mensaje: '', color: '', identificadorEnvio: uuid() };
}

const CLOSED_COPY: Partial<Record<EventState, { title: string; text: string }>> = {
  borrador: { title: 'La actividad aún no comienza', text: 'En unos momentos se abrirá la recepción de mensajes. Puedes ir escribiendo el tuyo.' },
  pausado: { title: 'Pausa breve', text: 'La recepción está en pausa por un momento. Tu mensaje se conserva; podrás enviarlo en cuanto se reanude.' },
  cerrado: { title: 'Recepción cerrada', text: 'La recepción de mensajes está cerrada en este momento.' },
  completado: { title: '¡El corazón está completo!', text: 'Todos los espacios ya tienen un mensaje. Gracias por tu intención de conectar.' },
  finalizado: { title: 'La actividad finalizó', text: 'Gracias por ser parte de Conectar desde el Corazón.' },
};

export function ParticipatePage() {
  const { codigo: rawCode = '' } = useParams();
  const codigo = rawCode.toUpperCase();
  const { state, connected, error: channelError } = useEventChannel(codigo, 'participante');

  const [draft, setDraft] = useState<Draft>(() => loadDraft(codigo));
  const [sent, setSent] = useState<SubmitResult | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(sentKey(codigo)) ?? 'null');
    } catch {
      return null;
    }
  });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Si el socket tarda (red del hospital), el estado inicial se pide también por HTTP.
  const [fallback, setFallback] = useState<typeof state>(null);
  useEffect(() => {
    publicApi
      .state(codigo)
      .then(setFallback)
      .catch((e: ApiError) => setLoadError(e.status === 404 ? 'No encontramos este evento. Verifica el código QR.' : e.message));
  }, [codigo]);
  const live = state ?? fallback;

  useEffect(() => {
    localStorage.setItem(draftKey(codigo), JSON.stringify(draft));
  }, [codigo, draft]);

  const max = live?.config.maxCaracteres ?? 120;
  const colores = useMemo(
    () => (live?.config.colores ?? COLOR_KEYS).filter((c): c is PostitColor => c in POSTIT_COLORS),
    [live?.config.colores],
  );
  const length = visibleLength(draft.mensaje.trim());
  const nameOk = draft.nombre.trim().replace(/\s+/g, ' ').length >= 3;
  const msgOk = length >= 3 && length <= max;
  const colorOk = !!draft.color && colores.includes(draft.color);
  const estado = live?.event.estado;
  const open = estado === 'activo';
  const brand = live?.invitacion ?? null;
  const canSend = nameOk && msgOk && colorOk && open && !sending;

  const update = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!canSend) return;
    setSending(true);
    setError(null);
    try {
      const result = await publicApi.submit(codigo, {
        nombre: draft.nombre.trim(),
        mensaje: draft.mensaje.trim(),
        color: draft.color,
        identificadorEnvio: draft.identificadorEnvio,
      });
      // Solo aquí, con la respuesta del servidor, se confirma el envío.
      localStorage.setItem(NAME_KEY, draft.nombre.trim());
      localStorage.setItem(sentKey(codigo), JSON.stringify(result));
      localStorage.removeItem(draftKey(codigo));
      setSent(result);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'No se pudo enviar tu mensaje. Inténtalo de nuevo.');
      // Ante un error de validación, se genera un nuevo identificador para el envío corregido.
      if (apiErr.status === 400) setDraft((d) => ({ ...d, identificadorEnvio: uuid() }));
    } finally {
      setSending(false);
    }
  };

  const writeAnother = () => {
    localStorage.removeItem(sentKey(codigo));
    setSent(null);
    setTouched(false);
    setDraft({ nombre: draft.nombre, mensaje: '', color: '', identificadorEnvio: uuid() });
  };

  const notFound = (loadError || channelError) && !live;

  return (
    <div className="relative min-h-[100dvh]">
      {!brand && (
        <>
          <ChristmasBackdrop intensity={0.7} />
          <PineBranch seed={3} className="pointer-events-none absolute -left-16 -top-8 w-72 opacity-70 sm:w-96" />
          <PineBranch seed={11} className="pointer-events-none absolute -right-16 -top-8 w-72 -scale-x-100 opacity-70 sm:w-96" />
        </>
      )}

      <div className="relative z-10 mx-auto flex min-h-[100dvh] max-w-xl flex-col px-4 pb-10 pt-6 sm:pt-10">
        <header className="flex flex-col items-center text-center">
          {brand ? (
            <>
              <p className="mt-2 text-[0.65rem] font-semibold uppercase tracking-[0.3em] text-gold-200/80">{brand.encabezado}</p>
              <h1 className="text-gilded mt-3 font-display text-4xl italic leading-tight sm:text-5xl">{brand.titulo}</h1>
              {brand.publicada && (
                <Link to={`/i/${brand.slug}`} className="mt-3 text-sm text-ivory/70 underline underline-offset-4">
                  Ver la invitación
                </Link>
              )}
            </>
          ) : (
            <>
              <Link to="/" aria-label="Ir a la página principal">
                <HospitalLogo className="h-11" />
              </Link>
              <BrandLine className="mt-4 !text-[0.62rem]" />
              <h1 className="mt-3 font-display text-4xl leading-none sm:text-5xl">
                Conectar desde <span className="text-gilded italic">el Corazón</span>
              </h1>
            </>
          )}
          {live && (
            <div className="mt-4 flex items-center gap-3 text-xs text-ivory/60">
              <span className="inline-flex items-center gap-1.5">
                {connected ? <Wifi className="h-3.5 w-3.5 text-emerald-300" /> : <WifiOff className="h-3.5 w-3.5 text-amber-300" />}
                {connected ? 'En vivo' : 'Reconectando…'}
              </span>
              <span className="h-3 w-px bg-ivory/20" />
              <span>
                <strong className="text-gold-200">{live.stats.aprobados}</strong> de {live.stats.capacidad} corazones conectados
              </span>
            </div>
          )}
        </header>

        <AnimatePresence mode="wait">
          {notFound ? (
            <motion.div key="nf" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass mt-10 rounded-3xl p-8 text-center">
              <TriangleAlert className="mx-auto h-10 w-10 text-gold" />
              <p className="mt-4 text-lg">{loadError ?? channelError}</p>
              <Link to="/" className="mt-6 inline-block text-sm font-semibold text-gold-200 underline-offset-4 hover:underline">
                Volver al inicio
              </Link>
            </motion.div>
          ) : !live ? (
            <motion.div key="loading" className="mt-20 flex justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <LoaderCircle className="h-8 w-8 animate-spin text-gold" />
            </motion.div>
          ) : sent ? (
            <SubmitConfirmation key="ok" result={sent} onWriteAnother={writeAnother} moderation={live.event.moderacion} invitation={!!brand} />
          ) : (
            <motion.form
              key="form"
              onSubmit={submit}
              noValidate
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20, filter: 'blur(6px)' }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="mt-7 flex flex-col gap-5"
            >
              <section className="glass rounded-3xl p-6 text-center">
                <p className="text-[0.65rem] font-semibold uppercase tracking-[0.3em] text-gold-200/80">{brand ? 'Tu mensaje' : 'Tu reflexión'}</p>
                <h2 className="mt-3 font-display text-[1.65rem] leading-tight sm:text-3xl">{live.event.pregunta}</h2>
              </section>

              {!open && estado && CLOSED_COPY[estado] && (
                <div className="flex gap-3 rounded-2xl bg-wine/30 p-4 ring-1 ring-wine-400/40" role="status">
                  <PauseCircle className="mt-0.5 h-5 w-5 shrink-0 text-gold-200" />
                  <div>
                    <p className="font-semibold">{CLOSED_COPY[estado]!.title}</p>
                    <p className="text-sm text-ivory/75">{CLOSED_COPY[estado]!.text}</p>
                  </div>
                </div>
              )}

              <div className="glass flex flex-col gap-5 rounded-3xl p-5 sm:p-6">
                <Field label="Nombre completo" htmlFor="nombre" error={touched && !nameOk ? 'Escribe tu nombre completo.' : undefined}>
                  <input
                    id="nombre"
                    autoComplete="name"
                    maxLength={100}
                    value={draft.nombre}
                    onChange={(e) => update({ nombre: e.target.value })}
                    placeholder="Ej. María José Pérez"
                    className="input"
                    aria-invalid={touched && !nameOk}
                  />
                </Field>

                <Field
                  label={brand ? 'Tus buenos deseos' : 'Tu pequeño gesto'}
                  htmlFor="mensaje"
                  error={touched && !msgOk ? (length > max ? `Máximo ${max} caracteres.` : 'Escribe tu mensaje.') : undefined}
                  aside={
                    <span className={`tabular-nums text-xs ${length > max ? 'text-rose-300' : length > max * 0.85 ? 'text-gold-200' : 'text-ivory/50'}`}>
                      {length}/{max}
                    </span>
                  }
                >
                  <textarea
                    id="mensaje"
                    rows={3}
                    value={draft.mensaje}
                    onChange={(e) => update({ mensaje: e.target.value })}
                    placeholder={brand ? 'Ej. ¡Que sean muy felices!' : 'Ej. Saludar con una sonrisa a cada persona que llega a mi oficina.'}
                    className="input resize-none leading-relaxed"
                    aria-invalid={touched && !msgOk}
                  />
                </Field>

                <fieldset>
                  <legend className="mb-3 flex w-full items-center justify-between text-sm font-semibold text-ivory/90">
                    Color de tu Post-it
                    {touched && !colorOk && <span className="text-xs font-normal text-rose-300">Elige un color.</span>}
                  </legend>
                  <div className="flex flex-wrap justify-center gap-3">
                    {colores.map((c) => {
                      const selected = draft.color === c;
                      return (
                        <label key={c} className="relative cursor-pointer" title={POSTIT_COLORS[c].nombre}>
                          <input
                            type="radio"
                            name="color"
                            value={c}
                            checked={selected}
                            onChange={() => update({ color: c })}
                            className="peer sr-only"
                          />
                          <span className="sr-only">{POSTIT_COLORS[c].nombre}</span>
                          <motion.span
                            animate={{ scale: selected ? 1.12 : 1, rotate: selected ? -4 : 0 }}
                            className="flex h-12 w-12 items-center justify-center rounded-[4px_4px_5px_14px] shadow-[0_8px_16px_-8px_rgba(0,0,0,.7)] ring-offset-2 ring-offset-forest peer-focus-visible:ring-2 peer-focus-visible:ring-gold"
                            style={{
                              background: POSTIT_COLORS[c].hex,
                              boxShadow: selected ? '0 0 0 3px #D4AF37, 0 10px 24px -8px rgba(212,175,55,.6)' : undefined,
                            }}
                          >
                            {selected && <Check className="h-5 w-5 text-forest/70" />}
                          </motion.span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </div>

              {/* Vista previa en tiempo real */}
              <div className="flex flex-col items-center py-2">
                <p className="mb-4 text-[0.65rem] font-semibold uppercase tracking-[0.3em] text-ivory/50">Así se verá tu Post-it</p>
                <motion.div
                  animate={{ rotate: [-2.5, -1.5, -2.5], y: [0, -4, 0] }}
                  transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                  className="w-[min(68vw,250px)]"
                >
                  <PostIt
                    color={draft.color || 'amarillo'}
                    mensaje={draft.mensaje}
                    nombre={draft.nombre}
                    placeholder="Tu mensaje aparecerá aquí…"
                    className={`w-full transition-opacity ${draft.color ? '' : 'opacity-70'}`}
                  />
                </motion.div>
              </div>

              <p className={`${brand ? 'hidden' : 'flex'} items-start gap-2 rounded-2xl bg-ivory/5 p-3 text-xs leading-relaxed text-ivory/65 ring-1 ring-ivory/10`}>
                <ShieldAlert className="mt-px h-4 w-4 shrink-0 text-gold/80" />
                {CONTENT.avisoPacientes}
              </p>

              <AnimatePresence>
                {error && (
                  <motion.p
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    role="alert"
                    className="flex items-start gap-2 rounded-2xl bg-wine/40 p-3 text-sm ring-1 ring-wine-400/50"
                  >
                    <TriangleAlert className="mt-px h-4 w-4 shrink-0 text-gold-200" /> {error}
                  </motion.p>
                )}
              </AnimatePresence>

              <Button type="submit" disabled={sending || !open} className="w-full py-4 text-lg" aria-busy={sending}>
                {sending ? (
                  <>
                    <LoaderCircle className="h-5 w-5 animate-spin" /> Enviando…
                  </>
                ) : (
                  <>
                    <Send className="h-5 w-5" /> Enviar mi Post-it
                  </>
                )}
              </Button>
            </motion.form>
          )}
        </AnimatePresence>

        <footer className="mt-auto pt-10 text-center text-[0.65rem] uppercase tracking-[0.25em] text-ivory/35">
          {brand ? 'Conectar desde el Corazón' : `${CONTENT.institucion} · ${CONTENT.departamento} · ${CONTENT.temporada}`}
        </footer>
      </div>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  error,
  aside,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label htmlFor={htmlFor} className="text-sm font-semibold text-ivory/90">
          {label} <span className="text-gold">*</span>
        </label>
        {aside}
      </div>
      {children}
      <AnimatePresence>
        {error && (
          <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-1.5 text-xs text-rose-300">
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
