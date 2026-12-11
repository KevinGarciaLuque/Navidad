import { BookHeart, Check, Download, Inbox, Search, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { adminApi, downloadBlob } from '../../../lib/adminApi';
import { colorHex } from '../../../lib/colors';
import { renderMemoryBook } from '../../../lib/memoryBook';
import { toast, toastError } from '../../../lib/toast';
import type { AdminMessage, EventDetail, MessageState } from '../../../lib/types';
import { cardEvent, cardFileName, renderWishCard } from '../../../lib/wishCard';
import { Action, Card, ConfirmAction, MessageBadge, Toggle } from '../ui';

type Filter = MessageState | 'todos';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'pendiente', label: 'Pendientes' },
  { id: 'aprobado', label: 'Aprobados' },
  { id: 'rechazado', label: 'Rechazados' },
  { id: 'eliminado', label: 'Eliminados' },
  { id: 'todos', label: 'Todos' },
];

interface Props {
  detail: EventDetail;
  messages: AdminMessage[];
  onChanged: () => void;
  /** Actualiza un mensaje en la lista sin esperar al servidor (respuesta inmediata). */
  onPatch: (m: AdminMessage) => void;
}

export function ModerationPanel({ detail, messages, onChanged, onPatch }: Props) {
  const { event, stats } = detail;
  const [filter, setFilter] = useState<Filter>(event.moderacion && stats.pendientes > 0 ? 'pendiente' : 'todos');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { pendiente: 0, aprobado: 0, rechazado: 0, eliminado: 0, todos: messages.length };
    messages.forEach((m) => c[m.estado]++);
    return c;
  }, [messages]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return messages.filter(
      (m) =>
        (filter === 'todos' || m.estado === filter) &&
        (!q || m.nombre.toLowerCase().includes(q) || m.mensaje.toLowerCase().includes(q)),
    );
  }, [messages, filter, query]);

  const act = async (m: AdminMessage, kind: 'approve' | 'reject' | 'remove') => {
    setBusy(`${kind}-${m.id}`);
    try {
      const r = await (kind === 'approve' ? adminApi.approve(m.id) : kind === 'reject' ? adminApi.reject(m.id) : adminApi.remove(m.id));
      onPatch(r.message);
      toast(kind === 'approve' ? 'Mensaje aprobado: ya vuela al corazón' : kind === 'reject' ? 'Mensaje rechazado' : 'Mensaje retirado del corazón');
      onChanged();
    } catch (err) {
      toastError(err);
      onChanged();
    } finally {
      setBusy(null);
    }
  };

  const downloadCard = async (m: AdminMessage) => {
    try {
      downloadBlob(await renderWishCard(m, cardEvent(detail.invitacion, event.nombre)), cardFileName(m.nombre));
    } catch (err) {
      toastError(err, 'No se pudo generar la tarjeta');
    }
  };

  const [bookProgress, setBookProgress] = useState<string | null>(null);

  const downloadBook = async () => {
    const approved = messages.filter((m) => m.estado === 'aprobado').sort((a, b) => a.fechaEnvio.localeCompare(b.fechaEnvio));
    setBookProgress('Preparando…');
    try {
      const blob = await renderMemoryBook({
        capacidad: event.capacidad,
        messages: approved,
        event: cardEvent(detail.invitacion, event.nombre),
        onProgress: (done, total) => setBookProgress(`Tarjeta ${done} de ${total}…`),
      });
      downloadBlob(blob, `libro-de-recuerdos-${event.codigo}.pdf`);
      toast('Libro de recuerdos descargado');
    } catch (err) {
      toastError(err, 'No se pudo generar el libro');
    } finally {
      setBookProgress(null);
    }
  };

  const approveAll = async () => {
    const pending = messages.filter((m) => m.estado === 'pendiente').sort((a, b) => a.fechaEnvio.localeCompare(b.fechaEnvio));
    setBusy('all');
    let ok = 0;
    for (const m of pending) {
      try {
        onPatch((await adminApi.approve(m.id)).message);
        ok++;
      } catch (err) {
        toastError(err);
        break;
      }
    }
    setBusy(null);
    if (ok) toast(`${ok} mensajes aprobados`);
    onChanged();
  };

  const setModeration = async (moderacion: boolean) => {
    try {
      await adminApi.updateEvent(event.id, { moderacion });
      toast(moderacion ? 'Moderación activada' : 'Moderación desactivada: los nuevos mensajes se aprueban solos');
      onChanged();
    } catch (err) {
      toastError(err);
    }
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
      <div className="space-y-4">
        <Toggle
          checked={event.moderacion}
          onChange={setModeration}
          label="Moderación previa"
          description={event.moderacion ? 'Los mensajes esperan tu aprobación.' : 'Se aprueban automáticamente.'}
        />
        <nav className="glass flex flex-wrap gap-1 rounded-2xl p-1.5 lg:flex-col lg:flex-nowrap" aria-label="Filtrar mensajes">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`flex shrink-0 items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                filter === f.id ? 'bg-gold/15 text-gold-200' : 'text-ivory/70 hover:bg-ivory/5'
              }`}
            >
              {f.label}
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  f.id === 'pendiente' && counts.pendiente ? 'bg-amber-400 text-forest' : 'bg-ivory/10'
                }`}
              >
                {counts[f.id]}
              </span>
            </button>
          ))}
        </nav>
        {counts.pendiente > 1 && (
          <ConfirmAction
            tone="ok"
            className="w-full"
            busy={busy === 'all'}
            icon={<Check className="h-4 w-4" />}
            confirmText={`¿Aprobar ${counts.pendiente}? Clic de nuevo`}
            onConfirm={approveAll}
          >
            Aprobar todos los pendientes
          </ConfirmAction>
        )}
        <div className="glass rounded-2xl p-4">
          <Action tone="gold" className="w-full" icon={<BookHeart className="h-4 w-4" />} busy={!!bookProgress} disabled={!counts.aprobado} onClick={downloadBook}>
            Libro de recuerdos
          </Action>
          <p className="mt-2 text-center text-xs text-ivory/55" aria-live="polite">
            {bookProgress ??
              (counts.aprobado
                ? `PDF con el corazón y ${counts.aprobado === 1 ? 'la tarjeta aprobada' : `las ${counts.aprobado} tarjetas aprobadas`}.`
                : 'Disponible cuando apruebes el primer mensaje.')}
          </p>
        </div>
      </div>

      <Card>
        <div className="relative mb-4">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ivory/40" />
          <input
            className="input pl-11"
            placeholder="Buscar por nombre o mensaje…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar mensajes"
          />
        </div>

        {visible.length === 0 ? (
          <div className="flex flex-col items-center py-14 text-center text-ivory/55">
            <Inbox className="h-10 w-10 text-gold/60" />
            <p className="mt-3">
              {filter === 'pendiente' ? 'No hay mensajes esperando revisión.' : 'No hay mensajes en esta vista.'}
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            <AnimatePresence initial={false}>
              {visible.map((m) => (
                <motion.li
                  key={m.id}
                  layout
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  className="flex flex-col gap-3 rounded-2xl bg-forest-900/45 p-4 ring-1 ring-ivory/8 sm:flex-row sm:items-start"
                >
                  <span
                    className="h-12 w-12 shrink-0 rounded-md shadow-md"
                    style={{ background: colorHex(m.color), transform: `rotate(${(m.id % 5) - 2}deg)` }}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-ivory">{m.nombre}</strong>
                      <MessageBadge estado={m.estado} />
                      {m.posicion !== null && <span className="text-xs text-ivory/45">Espacio {m.posicion + 1}</span>}
                      <time className="ml-auto text-xs text-ivory/45" dateTime={m.fechaEnvio}>
                        {new Date(m.fechaEnvio).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
                      </time>
                    </div>
                    <p className="mt-1.5 whitespace-pre-line break-words font-hand text-2xl leading-snug text-ivory/90">{m.mensaje}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col sm:flex-nowrap">
                    {(m.estado === 'pendiente' || m.estado === 'rechazado') && (
                      <Action
                        small
                        tone="ok"
                        icon={<Check className="h-3.5 w-3.5" />}
                        busy={busy === `approve-${m.id}`}
                        disabled={!!busy || stats.disponibles === 0}
                        title={stats.disponibles === 0 ? 'El corazón está lleno: aumenta la capacidad' : undefined}
                        onClick={() => act(m, 'approve')}
                      >
                        Aprobar
                      </Action>
                    )}
                    {m.estado === 'pendiente' && (
                      <Action
                        small
                        tone="danger"
                        icon={<X className="h-3.5 w-3.5" />}
                        busy={busy === `reject-${m.id}`}
                        disabled={!!busy}
                        onClick={() => act(m, 'reject')}
                      >
                        Rechazar
                      </Action>
                    )}
                    {(m.estado === 'aprobado' || m.estado === 'pendiente') && (
                      <Action small icon={<Download className="h-3.5 w-3.5" />} onClick={() => downloadCard(m)}>
                        Tarjeta
                      </Action>
                    )}
                    {m.estado !== 'eliminado' && m.estado !== 'pendiente' && (
                      <ConfirmAction
                        small
                        tone="danger"
                        icon={<Trash2 className="h-3.5 w-3.5" />}
                        busy={busy === `remove-${m.id}`}
                        disabled={!!busy && busy !== `remove-${m.id}`}
                        confirmText="¿Eliminar?"
                        onConfirm={() => act(m, 'remove')}
                      >
                        Eliminar
                      </ConfirmAction>
                    )}
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
        {stats.disponibles === 0 && counts.pendiente > 0 && (
          <p className="mt-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-200 ring-1 ring-amber-300/30">
            El corazón está lleno. Aumenta la capacidad en «Control» para aprobar los mensajes pendientes.
          </p>
        )}
      </Card>
    </div>
  );
}
