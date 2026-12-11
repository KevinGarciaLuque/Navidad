import { Gauge, Music, Palette, PenLine, Play, Save, Square, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { adminApi } from '../../../lib/adminApi';
import { COLOR_KEYS, POSTIT_COLORS } from '../../../lib/colors';
import { MUSIC } from '../../../lib/sound';
import { toast, toastError } from '../../../lib/toast';
import type { EventConfig, EventDetail, SoundTest } from '../../../lib/types';
import { Action, Card, Field, Toggle } from '../ui';

interface Props {
  detail: EventDetail;
  onChanged: () => void;
}

export function ConfigPanel({ detail, onChanged }: Props) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
      <div className="space-y-5">
        <EventInfoCard detail={detail} onChanged={onChanged} />
        <SoundTestCard eventId={detail.event.id} />
      </div>
      <DisplayConfigCard detail={detail} onChanged={onChanged} />
    </div>
  );
}

function EventInfoCard({ detail, onChanged }: Props) {
  const { event } = detail;
  const initial = useMemo(
    () => ({ nombre: event.nombre, pregunta: event.pregunta, descripcion: event.descripcion ?? '', codigo: event.codigo }),
    [event.nombre, event.pregunta, event.descripcion, event.codigo],
  );
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  useEffect(() => setForm(initial), [initial]);

  const dirty = (Object.keys(form) as (keyof typeof form)[]).some((k) => form[k] !== initial[k]);
  const save = async () => {
    setBusy(true);
    try {
      const patch: Record<string, string | null> = {};
      (Object.keys(form) as (keyof typeof form)[]).forEach((k) => {
        if (form[k] !== initial[k]) patch[k] = k === 'descripcion' && !form[k].trim() ? null : form[k];
      });
      await adminApi.updateEvent(event.id, patch);
      toast(patch.codigo ? 'Datos guardados. El código cambió: descarga de nuevo el QR.' : 'Datos del evento guardados');
      onChanged();
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      title="Datos del evento"
      icon={<PenLine className="h-5 w-5" />}
      actions={
        <Action tone="gold" small icon={<Save className="h-3.5 w-3.5" />} busy={busy} disabled={!dirty} onClick={save}>
          Guardar
        </Action>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre">
          <input className="input" value={form.nombre} maxLength={150} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
        </Field>
        <Field label="Pregunta en pantalla">
          <textarea
            className="input min-h-24"
            value={form.pregunta}
            maxLength={300}
            onChange={(e) => setForm({ ...form, pregunta: e.target.value })}
          />
        </Field>
        <Field label="Descripción (interna)">
          <textarea
            className="input min-h-20"
            value={form.descripcion}
            maxLength={2000}
            onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
          />
        </Field>
        <Field label="Código de acceso" hint="Cambiarlo invalida los QR ya impresos.">
          <input
            className="input font-mono uppercase"
            value={form.codigo}
            maxLength={32}
            onChange={(e) => setForm({ ...form, codigo: e.target.value.replace(/[^A-Za-z0-9-]/g, '').toUpperCase() })}
          />
        </Field>
      </div>
    </Card>
  );
}

type Draft = Pick<
  EventConfig,
  | 'sonidoActivo'
  | 'volumen'
  | 'musicaActiva'
  | 'duracionAnimacion'
  | 'duracionMensaje'
  | 'duracionAnimacionFinal'
  | 'velocidad'
  | 'maxCaracteres'
  | 'colores'
>;

function pick(c: EventConfig): Draft {
  const { sonidoActivo, volumen, musicaActiva, duracionAnimacion, duracionMensaje, duracionAnimacionFinal, velocidad, maxCaracteres, colores } = c;
  return { sonidoActivo, volumen, musicaActiva, duracionAnimacion, duracionMensaje, duracionAnimacionFinal, velocidad, maxCaracteres, colores };
}

function DisplayConfigCard({ detail, onChanged }: Props) {
  const initial = useMemo(() => pick(detail.config), [detail.config]);
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  useEffect(() => setDraft(initial), [initial]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const save = async () => {
    setBusy(true);
    try {
      const patch: Partial<Draft> = {};
      (Object.keys(draft) as (keyof Draft)[]).forEach((k) => {
        if (JSON.stringify(draft[k]) !== JSON.stringify(initial[k])) (patch as Record<string, unknown>)[k] = draft[k];
      });
      await adminApi.config(detail.event.id, patch);
      toast('Configuración aplicada en el auditorio');
      onChanged();
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(false);
    }
  };

  const toggleColor = (c: string) =>
    set('colores', draft.colores.includes(c) ? draft.colores.filter((x) => x !== c) : [...draft.colores, c]);

  return (
    <Card
      title="Pantalla y sonido"
      icon={<Gauge className="h-5 w-5" />}
      actions={
        <>
          {dirty && (
            <Action small onClick={() => setDraft(initial)}>
              Descartar
            </Action>
          )}
          <Action
            tone="gold"
            small
            icon={<Save className="h-3.5 w-3.5" />}
            busy={busy}
            disabled={!dirty || draft.colores.length === 0}
            onClick={save}
          >
            Guardar cambios
          </Action>
        </>
      }
    >
      <div className="space-y-6">
        <section className="space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-200/80">Animaciones</h3>
          <Slider
            label="Mensaje en primer plano"
            value={draft.duracionMensaje}
            min={1000}
            max={30000}
            step={500}
            format={secs}
            onChange={(v) => set('duracionMensaje', v)}
          />
          <Slider
            label="Vuelo hacia el corazón"
            value={draft.duracionAnimacion}
            min={600}
            max={10000}
            step={100}
            format={secs}
            onChange={(v) => set('duracionAnimacion', v)}
          />
          <Slider
            label="Secuencia final"
            value={draft.duracionAnimacionFinal}
            min={10000}
            max={60000}
            step={1000}
            format={secs}
            onChange={(v) => set('duracionAnimacionFinal', v)}
          />
          <div>
            <span className="mb-2 block text-sm text-ivory/80">Velocidad de la cola</span>
            <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
              {(
                [
                  ['normal', 'Normal', 'Siempre a ritmo completo'],
                  ['auto', 'Automática', 'Acelera si hay fila'],
                  ['rapida', 'Rápida', 'Siempre abreviada'],
                ] as const
              ).map(([id, label, hint]) => (
                <button
                  key={id}
                  onClick={() => set('velocidad', id)}
                  className={`rounded-2xl px-3 py-2.5 text-left ring-1 transition ${
                    draft.velocidad === id ? 'bg-gold/15 ring-gold/60' : 'ring-ivory/12 hover:bg-ivory/5'
                  }`}
                >
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block text-[11px] text-ivory/50">{hint}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold-200/80">
            <Palette className="h-3.5 w-3.5" /> Formulario del participante
          </h3>
          <div className="flex flex-wrap gap-2">
            {COLOR_KEYS.map((c) => {
              const on = draft.colores.includes(c);
              return (
                <button
                  key={c}
                  onClick={() => toggleColor(c)}
                  aria-pressed={on}
                  className={`flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 text-xs font-semibold ring-1 transition ${
                    on ? 'bg-ivory/10 ring-gold/50' : 'opacity-50 ring-ivory/10 hover:opacity-80'
                  }`}
                >
                  <span className="h-6 w-6 rounded-full shadow-inner" style={{ background: POSTIT_COLORS[c].hex }} />
                  {POSTIT_COLORS[c].nombre.replace(' pastel', '')}
                </button>
              );
            })}
          </div>
          {draft.colores.length === 0 && <p className="text-xs text-rose-300">Selecciona al menos un color.</p>}
          <Slider
            label="Máximo de caracteres por mensaje"
            value={draft.maxCaracteres}
            min={20}
            max={300}
            step={10}
            format={(v) => `${v}`}
            onChange={(v) => set('maxCaracteres', v)}
          />
        </section>

        <section className="space-y-3">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold-200/80">
            <Volume2 className="h-3.5 w-3.5" /> Sonido del auditorio
          </h3>
          <Toggle checked={draft.sonidoActivo} onChange={(v) => set('sonidoActivo', v)} label="Sonido activo" description="Campanas, llegadas y celebración." />
          <Toggle
            checked={draft.musicaActiva}
            onChange={(v) => set('musicaActiva', v)}
            disabled={!draft.sonidoActivo}
            label="Música ambiental"
            description="Fondo instrumental suave durante la actividad."
          />
          <Slider
            label="Volumen general"
            value={draft.volumen}
            min={0}
            max={100}
            step={5}
            format={(v) => `${v}%`}
            onChange={(v) => set('volumen', v)}
            disabled={!draft.sonidoActivo}
          />
        </section>
      </div>
    </Card>
  );
}

const secs = (ms: number) => `${(ms / 1000).toLocaleString('es', { maximumFractionDigits: 1 })} s`;

function Slider({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
  disabled?: boolean;
}) {
  return (
    <label className={`block ${disabled ? 'opacity-45' : ''}`}>
      <span className="mb-1.5 flex justify-between text-sm">
        <span className="text-ivory/80">{label}</span>
        <span className="font-semibold tabular-nums text-gold-200">{format(value)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#d4af37]"
      />
    </label>
  );
}

const TESTS: { id: Exclude<SoundTest, 'detener'>; label: string; src: string }[] = [
  { id: 'campana', label: 'Campana', src: '/audio/sfx-campana.wav' },
  { id: 'llegada', label: 'Llegada', src: '/audio/sfx-llegada.wav' },
  { id: 'destello', label: 'Destello', src: '/audio/sfx-destello.wav' },
  { id: 'latido', label: 'Latido', src: '/audio/sfx-latido.wav' },
  { id: 'union', label: 'Unión', src: '/audio/sfx-union.wav' },
  { id: 'musica-final', label: 'Música final', src: MUSIC.final },
];

function SoundTestCard({ eventId }: { eventId: number }) {
  const [target, setTarget] = useState<'local' | 'auditorio'>('local');
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => audio.current?.pause(), []);

  const stopLocal = () => {
    audio.current?.pause();
    audio.current = null;
    setPlaying(null);
  };

  const play = async (t: (typeof TESTS)[number]) => {
    if (target === 'local') {
      stopLocal();
      const a = new Audio(t.src);
      a.volume = 0.8;
      a.onended = () => setPlaying(null);
      audio.current = a;
      setPlaying(t.id);
      a.play().catch(() => setPlaying(null));
      return;
    }
    try {
      const r = await adminApi.soundTest(eventId, t.id);
      toast(r.pantallas ? `Sonando en ${r.pantallas} pantalla(s) del auditorio` : 'No hay pantallas del auditorio conectadas', r.pantallas ? 'ok' : 'info');
    } catch (err) {
      toastError(err);
    }
  };

  const stop = () => {
    if (target === 'local') stopLocal();
    else adminApi.soundTest(eventId, 'detener').catch(toastError);
  };

  return (
    <Card title="Prueba de sonido" icon={<Music className="h-5 w-5" />}>
      <div className="mb-4 inline-flex rounded-full bg-forest-900/50 p-1 ring-1 ring-ivory/10">
        {(
          [
            ['local', 'En este equipo'],
            ['auditorio', 'En el auditorio'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTarget(id)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${target === id ? 'bg-gold text-forest' : 'text-ivory/70'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {TESTS.map((t) => (
          <Action
            key={t.id}
            small
            tone={playing === t.id ? 'gold' : 'ghost'}
            icon={<Play className="h-3.5 w-3.5" />}
            onClick={() => play(t)}
          >
            {t.label}
          </Action>
        ))}
      </div>
      <Action small className="mt-3" icon={<Square className="h-3.5 w-3.5" />} onClick={stop}>
        Detener
      </Action>
      <p className="mt-3 text-xs text-ivory/50">
        «En el auditorio» suena en las pantallas conectadas, con el volumen configurado. La pantalla debe haber activado el sonido.
      </p>
    </Card>
  );
}
