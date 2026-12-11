import { CalendarHeart, ChevronRight, Heart, Inbox, Mail, Plus, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { AdminShell } from '../../components/admin/AdminShell';
import { CreateInvitationDialog } from '../../components/admin/event/CreateInvitationDialog';
import { Action, Card, EventBadge, Field, Toggle } from '../../components/admin/ui';
import { adminApi } from '../../lib/adminApi';
import { useAdminSession } from '../../lib/adminSession';
import { EVENT_TYPES, type EventType } from '../../lib/invitation';
import { toast, toastError } from '../../lib/toast';
import type { AdminEventSummary } from '../../lib/types';

export function AdminEventsPage() {
  const [events, setEvents] = useState<AdminEventSummary[] | null>(null);
  const [creating, setCreating] = useState<'invitacion' | 'corazon' | null>(null);
  const platform = useAdminSession()?.user.clienteId == null;

  const load = useCallback(async () => {
    try {
      setEvents((await adminApi.events()).events);
    } catch (err) {
      toastError(err, 'No se pudieron cargar los eventos');
      setEvents((prev) => prev ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AdminShell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-200/75">Eventos</p>
          <h1 className="font-display text-4xl sm:text-5xl">Mis celebraciones</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          {platform && (
            <Action icon={<Heart className="h-4 w-4" />} onClick={() => setCreating('corazon')}>
              Solo corazón (actividad)
            </Action>
          )}
          <Action tone="gold" icon={<Plus className="h-4 w-4" />} onClick={() => setCreating('invitacion')}>
            Nueva invitación
          </Action>
        </div>
      </div>

      {events === null ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="glass h-44 animate-pulse rounded-3xl" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <Card>
          <div className="flex flex-col items-center py-10 text-center">
            <CalendarHeart className="h-12 w-12 text-gold" />
            <p className="mt-4 font-display text-3xl">Aún no hay eventos</p>
            <p className="mt-1 text-ivory/60">Crea tu primera invitación: boda, XV años, cumpleaños y más.</p>
            <Action tone="gold" className="mt-6" icon={<Plus className="h-4 w-4" />} onClick={() => setCreating('invitacion')}>
              Crear invitación
            </Action>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {events.map((e) => {
            const pct = e.capacidad ? Math.min(100, Math.round((e.aprobados / e.capacidad) * 100)) : 0;
            return (
              <Link
                key={e.id}
                to={`/admin/eventos/${e.id}`}
                className="glass group block rounded-3xl p-5 transition hover:-translate-y-0.5 hover:ring-1 hover:ring-gold/40 sm:p-6"
              >
                <div className="flex flex-col-reverse items-start gap-2 sm:flex-row sm:justify-between sm:gap-3">
                  <div className="w-full min-w-0 sm:w-auto">
                    <h2 className="line-clamp-2 break-words font-display text-2xl sm:line-clamp-1">{e.nombre}</h2>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-gold-200/80">
                      {e.slug ? (
                        <>
                          <Mail className="h-3.5 w-3.5" /> {EVENT_TYPES[e.tipo as EventType]?.nombre} · /i/{e.slug}
                        </>
                      ) : (
                        <span className="font-mono tracking-wider">{e.codigo}</span>
                      )}
                      {platform && e.cliente && <span className="text-ivory/50">· {e.cliente}</span>}
                    </p>
                  </div>
                  <EventBadge estado={e.estado} />
                </div>
                <div className="mt-5 flex items-end justify-between gap-3">
                  <div className="flex gap-5 text-sm text-ivory/70">
                    <span className="flex items-center gap-1.5">
                      <Heart className="h-4 w-4 text-rose-300" /> {e.aprobados} de {e.capacidad}
                    </span>
                    {e.pendientes > 0 && (
                      <span className="flex items-center gap-1.5 text-amber-200">
                        <Inbox className="h-4 w-4" /> {e.pendientes} por revisar
                      </span>
                    )}
                  </div>
                  <ChevronRight className="h-5 w-5 text-ivory/40 transition group-hover:translate-x-1 group-hover:text-gold" />
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ivory/10">
                  <div className="h-full rounded-full bg-[linear-gradient(90deg,#8d2535,#d4af37)]" style={{ width: `${pct}%` }} />
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {creating === 'corazon' && <CreateEventDialog key="c" onClose={() => setCreating(null)} />}
        {creating === 'invitacion' && <CreateInvitationDialog key="i" onClose={() => setCreating(null)} />}
      </AnimatePresence>
    </AdminShell>
  );
}

function CreateEventDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [nombre, setNombre] = useState('');
  const [pregunta, setPregunta] = useState('¿Qué mensaje quieres dejar en nuestro corazón?');
  const [codigo, setCodigo] = useState('');
  const [capacidad, setCapacidad] = useState(50);
  const [moderacion, setModeracion] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const detail = await adminApi.createEvent({
        nombre,
        pregunta,
        capacidad,
        moderacion,
        ...(codigo.trim() ? { codigo: codigo.trim().toUpperCase() } : {}),
      });
      toast('Evento creado');
      navigate(`/admin/eventos/${detail.event.id}`);
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        initial={{ y: 30, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 20, opacity: 0 }}
        className="glass max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-3xl p-6 sm:p-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="crear-titulo"
      >
        <div className="mb-6 flex items-center justify-between">
          <h2 id="crear-titulo" className="font-display text-3xl">Nuevo evento</h2>
          <button type="button" onClick={onClose} className="text-ivory/60 hover:text-ivory" aria-label="Cerrar">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4">
          <Field label="Nombre">
            <input className="input" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={150} required />
          </Field>
          <Field label="Pregunta que verá el público">
            <textarea className="input min-h-24" value={pregunta} onChange={(e) => setPregunta(e.target.value)} maxLength={300} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Capacidad del corazón" hint="Espacios disponibles (1 a 500). Se puede cambiar después.">
              <input
                className="input"
                type="number"
                min={1}
                max={500}
                value={capacidad}
                onChange={(e) => setCapacidad(Number(e.target.value))}
              />
            </Field>
            <Field label="Código de acceso" hint="Opcional. Si lo dejas vacío se genera uno.">
              <input
                className="input font-mono uppercase"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/[^A-Za-z0-9-]/g, ''))}
                maxLength={32}
                placeholder="MIEVENTO"
              />
            </Field>
          </div>
          <Toggle
            checked={moderacion}
            onChange={setModeracion}
            label="Moderación previa"
            description="Los mensajes esperan tu aprobación antes de aparecer en pantalla."
          />
        </div>
        <div className="mt-7 flex justify-end gap-3">
          <Action onClick={onClose}>Cancelar</Action>
          <Action tone="gold" type="submit" busy={busy}>
            Crear evento
          </Action>
        </div>
      </motion.form>
    </motion.div>
  );
}
