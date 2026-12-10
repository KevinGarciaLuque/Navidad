import {
  CirclePause,
  CirclePlay,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Flag,
  Heart,
  ImageDown,
  Lock,
  Minus,
  MonitorPlay,
  Plus,
  QrCode,
  RotateCcw,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { adminApi, downloadBlob } from '../../../lib/adminApi';
import { participateUrl, PUBLIC_URL } from '../../../lib/config';
import { renderHeartPng } from '../../../lib/heartPng';
import { toast, toastError } from '../../../lib/toast';
import type { EventDetail, Presence, PublicMessage, StatusAction } from '../../../lib/types';
import { PostItHeart } from '../../heart/PostItHeart';
import { Action, Card, ConfirmAction, EventBadge, Stat, Toggle } from '../ui';

interface Props {
  detail: EventDetail;
  messages: PublicMessage[];
  presence: Presence | null;
  connected: boolean;
  onChanged: () => void;
}

export function ControlPanel({ detail, messages, presence, connected, onChanged }: Props) {
  const { event, stats } = detail;
  const p = presence ?? detail.presence;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <Card
          title="Corazón en vivo"
          icon={<Heart className="h-5 w-5" />}
          actions={
            <>
              <a
                href={`/auditorio/${event.codigo}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-ivory/5 px-4 py-2 text-sm font-semibold ring-1 ring-ivory/15 hover:bg-ivory/10"
              >
                <MonitorPlay className="h-4 w-4" /> Abrir auditorio
              </a>
              <HeartPngButton detail={detail} messages={messages} />
            </>
          }
        >
          <div className="relative aspect-[1.08] w-full rounded-2xl bg-forest-900/40 ring-1 ring-ivory/8">
            <div className="absolute inset-3">
              <PostItHeart capacity={event.capacidad} messages={messages} showText={false} fill={0.94} />
            </div>
          </div>
          <div className="mt-4">
            <div className="mb-1.5 flex justify-between text-sm">
              <span className="text-ivory/70">
                <strong className="font-display text-2xl text-ivory">{stats.aprobados}</strong> de {stats.capacidad} corazones conectados
              </span>
              <span className="font-semibold text-gold-200">{stats.porcentaje}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-ivory/10">
              <div
                className="h-full rounded-full bg-[linear-gradient(90deg,#8d2535,#d4af37,#f6e39e)] transition-[width] duration-700"
                style={{ width: `${stats.porcentaje}%` }}
              />
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Recibidos" value={stats.recibidos} />
          <Stat label="Pendientes" value={stats.pendientes} tone="gold" />
          <Stat label="Disponibles" value={stats.disponibles} tone="green" />
          <Stat label="Rechazados / eliminados" value={stats.rechazados + stats.eliminados} tone="wine" />
        </div>

        <Card title="Conectados ahora" icon={<Users className="h-5 w-5" />} actions={<LiveDot connected={connected} />}>
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Pantallas" value={p?.pantallas ?? '—'} sub={<MonitorPlay className="h-3.5 w-3.5" />} />
            <Stat label="Celulares" value={p?.participantes ?? '—'} sub={<Smartphone className="h-3.5 w-3.5" />} />
            <Stat label="Administradores" value={p?.administradores ?? '—'} />
          </div>
          {p && p.pantallas === 0 && (
            <p className="mt-3 text-sm text-amber-200/90">
              No hay ninguna pantalla de auditorio conectada a este evento.
            </p>
          )}
        </Card>
      </div>

      <div className="space-y-5">
        <StatusCard detail={detail} onChanged={onChanged} />
        <CapacityCard detail={detail} onChanged={onChanged} />
        <QrCard codigo={event.codigo} />
        <CelebrationCard detail={detail} onChanged={onChanged} />
        <Card title="Exportar" icon={<Download className="h-5 w-5" />}>
          <div className="flex flex-wrap gap-2">
            <Action
              icon={<FileSpreadsheet className="h-4 w-4" />}
              onClick={() => adminApi.downloadCsv(event.id).then(() => toast('CSV descargado'), (e) => toastError(e))}
            >
              Mensajes (CSV para Excel)
            </Action>
            <HeartPngButton detail={detail} messages={messages} label="Corazón (PNG)" />
          </div>
        </Card>
      </div>
    </div>
  );
}

function LiveDot({ connected }: { connected: boolean }) {
  return (
    <span className={`flex items-center gap-2 text-xs font-semibold ${connected ? 'text-emerald-300' : 'text-amber-200'}`}>
      <span className={`h-2 w-2 rounded-full ${connected ? 'animate-pulse bg-emerald-400' : 'bg-amber-400'}`} />
      {connected ? 'En vivo' : 'Reconectando…'}
    </span>
  );
}

const STATUS_ACTIONS: { action: StatusAction; label: string; icon: typeof CirclePlay; tone: 'gold' | 'ghost' | 'danger' | 'ok'; confirm?: string }[] = [
  { action: 'open', label: 'Abrir recepción', icon: CirclePlay, tone: 'ok' },
  { action: 'resume', label: 'Reanudar', icon: CirclePlay, tone: 'ok' },
  { action: 'pause', label: 'Pausar', icon: CirclePause, tone: 'ghost' },
  { action: 'close', label: 'Cerrar recepción', icon: Lock, tone: 'danger', confirm: '¿Cerrar? Clic de nuevo' },
  { action: 'finish', label: 'Finalizar evento', icon: Flag, tone: 'danger', confirm: '¿Finalizar? Clic de nuevo' },
];

const ALLOWED: Record<string, StatusAction[]> = {
  borrador: ['open', 'close', 'finish'],
  activo: ['pause', 'close', 'finish'],
  pausado: ['resume', 'close', 'finish'],
  cerrado: ['open', 'finish'],
  completado: ['finish'],
  finalizado: ['open'],
};

function StatusCard({ detail, onChanged }: { detail: EventDetail; onChanged: () => void }) {
  const { event } = detail;
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (action: StatusAction) => {
    setBusy(action);
    try {
      await adminApi.status(event.id, action);
      toast('Estado actualizado');
      onChanged();
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(null);
    }
  };

  const setModeration = async (moderacion: boolean) => {
    setBusy('mod');
    try {
      await adminApi.updateEvent(event.id, { moderacion });
      toast(moderacion ? 'Moderación activada' : 'Los mensajes se aprobarán automáticamente');
      onChanged();
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(null);
    }
  };

  const allowed = ALLOWED[event.estado] ?? [];
  return (
    <Card title="Estado" icon={<CirclePlay className="h-5 w-5" />} actions={<EventBadge estado={event.estado} />}>
      {event.estado === 'completado' && (
        <p className="mb-3 text-sm text-gold-200/90">El corazón está completo. Aumenta la capacidad para recibir más mensajes.</p>
      )}
      <div className="flex flex-wrap gap-2">
        {STATUS_ACTIONS.filter((a) => allowed.includes(a.action)).map((a) => {
          const Icon = a.icon;
          const common = { tone: a.tone, busy: busy === a.action, icon: <Icon className="h-4 w-4" /> } as const;
          return a.confirm ? (
            <ConfirmAction key={a.action} {...common} confirmText={a.confirm} onConfirm={() => run(a.action)}>
              {a.label}
            </ConfirmAction>
          ) : (
            <Action key={a.action} {...common} onClick={() => run(a.action)}>
              {a.label}
            </Action>
          );
        })}
      </div>
      <div className="mt-4">
        <Toggle
          checked={event.moderacion}
          disabled={busy === 'mod'}
          onChange={setModeration}
          label="Moderación previa"
          description={event.moderacion ? 'Apruebas cada mensaje antes de mostrarlo.' : 'Los mensajes aparecen de inmediato.'}
        />
      </div>
    </Card>
  );
}

function CapacityCard({ detail, onChanged }: { detail: EventDetail; onChanged: () => void }) {
  const { event, stats } = detail;
  const [value, setValue] = useState(event.capacidad);
  const [busy, setBusy] = useState(false);
  useEffect(() => setValue(event.capacidad), [event.capacidad]);

  const min = Math.max(1, stats.aprobados);
  const invalid = !Number.isInteger(value) || value < min || value > 500;
  const apply = async () => {
    setBusy(true);
    try {
      const r = await adminApi.capacity(event.id, value);
      toast(
        r.celebracion
          ? '¡Capacidad alcanzada! Comienza la celebración en el auditorio.'
          : `Capacidad actualizada de ${r.anterior} a ${value}${r.reubicados.length ? ` (${r.reubicados.length} notas reubicadas)` : ''}`,
      );
      onChanged();
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Capacidad del corazón" icon={<Heart className="h-5 w-5" />}>
      <div className="flex items-center gap-2">
        <button
          className="flex h-11 w-11 items-center justify-center rounded-full ring-1 ring-ivory/15 hover:bg-ivory/10 disabled:opacity-40"
          onClick={() => setValue((v) => Math.max(min, v - 1))}
          disabled={value <= min}
          aria-label="Disminuir"
        >
          <Minus className="h-4 w-4" />
        </button>
        <input
          className="input w-28 text-center font-display text-2xl"
          type="number"
          min={min}
          max={500}
          value={Number.isNaN(value) ? '' : value}
          onChange={(e) => setValue(Number(e.target.value))}
          onKeyDown={(e) => e.key === 'Enter' && !invalid && value !== event.capacidad && apply()}
          aria-label="Nueva capacidad"
        />
        <button
          className="flex h-11 w-11 items-center justify-center rounded-full ring-1 ring-ivory/15 hover:bg-ivory/10 disabled:opacity-40"
          onClick={() => setValue((v) => Math.min(500, v + 1))}
          disabled={value >= 500}
          aria-label="Aumentar"
        >
          <Plus className="h-4 w-4" />
        </button>
        <Action tone="gold" className="ml-auto" busy={busy} disabled={invalid || value === event.capacidad} onClick={apply}>
          Aplicar
        </Action>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {[10, 25, 50, 75, 100, 150].map((n) => (
          <button
            key={n}
            disabled={n < min}
            onClick={() => setValue(n)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 transition disabled:opacity-30 ${
              value === n ? 'bg-gold/20 text-gold-200 ring-gold/50' : 'text-ivory/70 ring-ivory/15 hover:bg-ivory/10'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <p className={`mt-3 text-xs ${invalid ? 'text-rose-300' : 'text-ivory/50'}`}>
        {invalid
          ? `Debe estar entre ${min} y 500 (hay ${stats.aprobados} mensajes aprobados).`
          : 'El corazón se reorganiza en vivo; ninguna nota se pierde.'}
      </p>
    </Card>
  );
}

function QrCard({ codigo }: { codigo: string }) {
  const url = participateUrl(codigo);
  const [svg, setSvg] = useState('');
  useEffect(() => {
    QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1d0f17', light: '#fff8e7' } }).then(setSvg);
  }, [url]);

  const downloadPng = async () => {
    const dataUrl = await QRCode.toDataURL(url, {
      width: 1600,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#1d0f17', light: '#ffffff' },
    });
    downloadBlob(await (await fetch(dataUrl)).blob(), `qr-${codigo}.png`);
  };
  const downloadSvg = () => downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `qr-${codigo}.svg`);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast('Enlace copiado');
    } catch {
      toast(url, 'info', 8000);
    }
  };

  return (
    <Card title="Código QR" icon={<QrCode className="h-5 w-5" />}>
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div
          className="w-40 shrink-0 overflow-hidden rounded-2xl bg-ivory p-2 ring-2 ring-gold/50 [&_svg]:h-auto [&_svg]:w-full"
          dangerouslySetInnerHTML={{ __html: svg }}
          aria-label={`Código QR para ${url}`}
          role="img"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="break-all rounded-xl bg-forest-900/50 px-3 py-2 font-mono text-xs text-ivory/75 ring-1 ring-ivory/10">{url}</p>
          {PUBLIC_URL.includes('localhost') && (
            <p className="text-xs text-amber-200/85">
              El enlace usa «localhost»: los celulares no podrán abrirlo. Abre el panel con la IP de la red o configura VITE_PUBLIC_URL.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Action small icon={<Copy className="h-3.5 w-3.5" />} onClick={copy}>
              Copiar enlace
            </Action>
            <Action small icon={<ImageDown className="h-3.5 w-3.5" />} onClick={downloadPng}>
              PNG
            </Action>
            <Action small icon={<ImageDown className="h-3.5 w-3.5" />} onClick={downloadSvg} disabled={!svg}>
              SVG
            </Action>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ring-1 ring-ivory/15 hover:bg-ivory/10"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Probar
            </a>
          </div>
        </div>
      </div>
    </Card>
  );
}

function CelebrationCard({ detail, onChanged }: { detail: EventDetail; onChanged: () => void }) {
  const { event, celebracion } = detail;
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (kind: 'replay' | 'reset') => {
    setBusy(kind);
    try {
      if (kind === 'replay') await adminApi.replay(event.id);
      else await adminApi.resetCelebration(event.id);
      toast(kind === 'replay' ? 'Celebración enviada al auditorio' : 'Celebración reiniciada');
      onChanged();
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card title="Celebración final" icon={<Sparkles className="h-5 w-5" />}>
      <p className="mb-3 text-sm text-ivory/65">
        {celebracion.fecha
          ? `Se ejecutó el ${new Date(celebracion.fecha).toLocaleString('es')} (capacidad ${celebracion.capacidad}).`
          : 'Aún no se ha ejecutado. Comienza sola cuando el corazón se completa.'}
      </p>
      <div className="flex flex-wrap gap-2">
        <ConfirmAction
          tone="gold"
          icon={<Sparkles className="h-4 w-4" />}
          busy={busy === 'replay'}
          confirmText="¿Reproducir ahora? Clic de nuevo"
          onConfirm={() => run('replay')}
        >
          Reproducir en el auditorio
        </ConfirmAction>
        <ConfirmAction
          icon={<RotateCcw className="h-4 w-4" />}
          busy={busy === 'reset'}
          confirmText="¿Reiniciar? Clic de nuevo"
          onConfirm={() => run('reset')}
        >
          Reiniciar
        </ConfirmAction>
      </div>
      <p className="mt-2 text-xs text-ivory/45">Reiniciar detiene la animación y permite que se dispare otra vez al completarse.</p>
    </Card>
  );
}

function HeartPngButton({ detail, messages, label = 'PNG' }: { detail: EventDetail; messages: PublicMessage[]; label?: string }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const blob = await renderHeartPng({
        capacidad: detail.event.capacidad,
        messages,
        nombre: detail.event.nombre,
        brand: detail.invitacion,
      });
      downloadBlob(blob, `corazon-${detail.event.codigo}.png`);
      toast('Imagen del corazón descargada');
    } catch (err) {
      toastError(err, 'No se pudo generar la imagen');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Action icon={<ImageDown className="h-4 w-4" />} busy={busy} onClick={run}>
      {label}
    </Action>
  );
}
