import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { dismissToast, useToasts } from '../../lib/toast';
import type { EventState, MessageState } from '../../lib/types';

export function Card({
  title,
  icon,
  actions,
  children,
  className = '',
}: {
  title?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`glass rounded-3xl p-5 sm:p-6 ${className}`}>
      {(title || actions) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && (
            <h2 className="flex items-center gap-2.5 font-display text-2xl leading-none text-ivory">
              {icon && <span className="text-gold">{icon}</span>}
              {title}
            </h2>
          )}
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

type Tone = 'gold' | 'wine' | 'ghost' | 'danger' | 'ok';
const TONES: Record<Tone, string> = {
  gold: 'bg-[linear-gradient(135deg,#f6e39e,#d4af37_45%,#b8902a)] text-forest hover:brightness-110',
  wine: 'bg-[linear-gradient(135deg,#b4404f,#8d2535)] text-ivory ring-1 ring-gold/25 hover:brightness-110',
  ghost: 'bg-ivory/5 text-ivory ring-1 ring-ivory/15 hover:bg-ivory/10',
  danger: 'bg-rose-500/10 text-rose-200 ring-1 ring-rose-300/30 hover:bg-rose-500/20',
  ok: 'bg-emerald-500/12 text-emerald-200 ring-1 ring-emerald-300/30 hover:bg-emerald-500/20',
};

interface ActionProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: Tone;
  busy?: boolean;
  icon?: ReactNode;
  small?: boolean;
}

export function Action({ tone = 'ghost', busy, icon, small, className = '', children, disabled, ...rest }: ActionProps) {
  return (
    <button
      type="button"
      disabled={disabled || busy}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
        small ? 'px-3.5 py-1.5 text-xs' : 'px-5 py-2.5 text-sm'
      } ${TONES[tone]} ${className}`}
      {...rest}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

/** Botón que pide confirmación con un segundo clic (para acciones delicadas). */
export function ConfirmAction({
  confirmText = '¿Confirmar?',
  onConfirm,
  ...props
}: Omit<ActionProps, 'onClick'> & { confirmText?: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Action
      {...props}
      tone={armed ? 'wine' : props.tone}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else setArmed(true);
      }}
    >
      {armed ? confirmText : props.children}
    </Action>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.18em] text-gold-200/80">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-ivory/50">{hint}</span>}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-2xl bg-forest-900/40 px-4 py-3 text-left ring-1 ring-ivory/10 transition hover:ring-gold/30 disabled:opacity-50"
    >
      <span>
        <span className="block font-semibold text-ivory">{label}</span>
        {description && <span className="block text-xs text-ivory/55">{description}</span>}
      </span>
      <span
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-gold' : 'bg-ivory/15'}`}
        aria-hidden
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-ivory shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`}
        />
      </span>
    </button>
  );
}

export function Stat({ label, value, tone = 'ivory', sub }: { label: string; value: ReactNode; tone?: 'ivory' | 'gold' | 'wine' | 'green'; sub?: ReactNode }) {
  const color = { ivory: 'text-ivory', gold: 'text-gold-200', wine: 'text-rose-300', green: 'text-emerald-300' }[tone];
  return (
    <div className="min-w-0 rounded-2xl bg-forest-900/45 px-2.5 py-3 ring-1 ring-ivory/8 sm:px-4">
      <div className={`font-display text-4xl leading-none ${color}`}>{value}</div>
      <div className="mt-1.5 break-words text-[0.65rem] uppercase text-ivory/55 sm:text-xs sm:tracking-[0.16em]">{label}</div>
      {sub && <div className="mt-1 text-xs text-ivory/45">{sub}</div>}
    </div>
  );
}

export const EVENT_STATE_LABEL: Record<EventState, { text: string; cls: string }> = {
  borrador: { text: 'Borrador', cls: 'bg-ivory/10 text-ivory/80 ring-ivory/20' },
  activo: { text: 'Recibiendo mensajes', cls: 'bg-emerald-500/15 text-emerald-200 ring-emerald-300/40' },
  pausado: { text: 'En pausa', cls: 'bg-amber-500/15 text-amber-200 ring-amber-300/40' },
  cerrado: { text: 'Cerrado', cls: 'bg-rose-500/15 text-rose-200 ring-rose-300/40' },
  completado: { text: 'Corazón completo', cls: 'bg-gold/20 text-gold-200 ring-gold/50' },
  finalizado: { text: 'Finalizado', cls: 'bg-ivory/10 text-ivory/60 ring-ivory/20' },
};

export function EventBadge({ estado }: { estado: EventState }) {
  const s = EVENT_STATE_LABEL[estado];
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ${s.cls}`}>{s.text}</span>;
}

export const MESSAGE_STATE_LABEL: Record<MessageState, { text: string; cls: string }> = {
  pendiente: { text: 'Pendiente', cls: 'bg-amber-500/15 text-amber-200 ring-amber-300/40' },
  aprobado: { text: 'Aprobado', cls: 'bg-emerald-500/15 text-emerald-200 ring-emerald-300/40' },
  rechazado: { text: 'Rechazado', cls: 'bg-rose-500/15 text-rose-200 ring-rose-300/40' },
  eliminado: { text: 'Eliminado', cls: 'bg-ivory/10 text-ivory/55 ring-ivory/20' },
};

export function MessageBadge({ estado }: { estado: MessageState }) {
  const s = MESSAGE_STATE_LABEL[estado];
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${s.cls}`}>{s.text}</span>;
}

export function Toaster() {
  const toasts = useToasts();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            className={`pointer-events-auto flex max-w-lg items-start gap-3 rounded-2xl px-4 py-3 text-sm shadow-2xl ring-1 backdrop-blur ${
              t.kind === 'error'
                ? 'bg-[#3a1018]/95 text-rose-100 ring-rose-300/40'
                : t.kind === 'info'
                  ? 'bg-forest/95 text-ivory ring-gold/30'
                  : 'bg-[#0d2f22]/95 text-emerald-100 ring-emerald-300/40'
            }`}
          >
            {t.kind === 'error' ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : t.kind === 'info' ? (
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span className="flex-1">{t.text}</span>
            <button onClick={() => dismissToast(t.id)} aria-label="Cerrar aviso" className="opacity-60 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
