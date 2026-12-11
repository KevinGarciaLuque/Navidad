import { AlertTriangle, CalendarDays, MapPin, MessageCircle, Phone, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router';
import { AdminShell } from '../../components/admin/AdminShell';
import { Action, Card, ConfirmAction } from '../../components/admin/ui';
import { adminApi } from '../../lib/adminApi';
import { useAdminSession } from '../../lib/adminSession';
import { money, shortDate, totalLabel, type Reservation, type ReservationState } from '../../lib/rental';
import { toast, toastError } from '../../lib/toast';

const STATES: Record<ReservationState, { text: string; plural: string; cls: string }> = {
  nueva: { text: 'Nueva', plural: 'Nuevas', cls: 'bg-amber-500/15 text-amber-200 ring-amber-300/40' },
  confirmada: { text: 'Confirmada', plural: 'Confirmadas', cls: 'bg-emerald-500/15 text-emerald-200 ring-emerald-300/40' },
  completada: { text: 'Completada', plural: 'Completadas', cls: 'bg-ivory/10 text-ivory/80 ring-ivory/20' },
  cancelada: { text: 'Cancelada', plural: 'Canceladas', cls: 'bg-rose-500/15 text-rose-200 ring-rose-300/40' },
};

/** Enlace de WhatsApp al cliente. Los números de 8 dígitos son de Honduras. */
function whatsappTo(r: Reservation) {
  const digits = r.telefono.replace(/\D/g, '');
  const phone = digits.length === 8 ? `504${digits}` : digits;
  const text = `¡Hola ${r.nombre}! Te escribimos de Voilà sobre tu reserva ${r.codigo} para el ${shortDate(r.fecha)}.`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function AdminReservationsPage() {
  const session = useAdminSession();
  const [reservations, setReservations] = useState<Reservation[] | null>(null);
  const [filter, setFilter] = useState<ReservationState | 'todas'>('todas');

  const load = useCallback(
    () =>
      adminApi
        .reservations()
        .then((r) => setReservations(r.reservations))
        .catch((e) => toastError(e, 'No se pudieron cargar las reservas')),
    [],
  );
  const platform = !!session && session.user.clienteId == null;
  useEffect(() => {
    if (!platform) return;
    void load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load, platform]);

  if (session && !platform) return <Navigate to="/admin" replace />;

  const shown = reservations?.filter((r) => filter === 'todas' || r.estado === filter) ?? [];
  const count = (state: ReservationState) => reservations?.filter((r) => r.estado === state).length ?? 0;

  const setState = async (r: Reservation, estado: ReservationState) => {
    try {
      await adminApi.setReservationState(r.id, estado);
      toast(`${r.codigo}: ${STATES[estado].text.toLowerCase()}`);
      await load();
    } catch (err) {
      toastError(err);
    }
  };
  const remove = async (r: Reservation) => {
    try {
      await adminApi.deleteReservation(r.id);
      toast('Reserva eliminada');
      await load();
    } catch (err) {
      toastError(err);
    }
  };

  return (
    <AdminShell>
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-200/75">Voilà</p>
        <h1 className="font-display text-4xl sm:text-5xl">Reservas</h1>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        <Action small tone={filter === 'todas' ? 'gold' : 'ghost'} onClick={() => setFilter('todas')}>
          Todas ({reservations?.length ?? 0})
        </Action>
        {(Object.keys(STATES) as ReservationState[]).map((s) => (
          <Action key={s} small tone={filter === s ? 'gold' : 'ghost'} onClick={() => setFilter(s)}>
            {STATES[s].plural} ({count(s)})
          </Action>
        ))}
      </div>

      {reservations === null ? (
        <div className="glass h-40 animate-pulse rounded-3xl" />
      ) : !shown.length ? (
        <Card>
          <p className="py-8 text-center text-ivory/60">
            {reservations.length ? 'No hay reservas en este estado.' : 'Cuando alguien reserve en tu página, aparecerá aquí.'}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {shown.map((r) => {
            const sameDay =
              r.estado === 'nueva' || r.estado === 'confirmada'
                ? reservations.filter((o) => o.id !== r.id && o.fecha === r.fecha && o.estado === 'confirmada')
                : [];
            return (
              <Card key={r.id}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-ivory/50">
                      {r.codigo} · recibida el {new Date(r.creada).toLocaleDateString('es-HN')}
                    </p>
                    <h2 className="font-display text-3xl leading-tight">{r.nombre}</h2>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${STATES[r.estado].cls}`}>{STATES[r.estado].text}</span>
                </div>
                <div className="mt-3 space-y-1.5 text-sm text-ivory/80">
                  <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-gold" /> <strong>{shortDate(r.fecha)}</strong></p>
                  <p className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0 text-gold" /> {r.lugar}</p>
                  <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-gold" /> {r.telefono}</p>
                </div>
                {sameDay.length > 0 && (
                  <p className="mt-3 flex items-start gap-2 rounded-2xl bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    Ya tienes confirmada {sameDay.map((o) => o.codigo).join(', ')} ese mismo día. Revisa que te alcance el equipo.
                  </p>
                )}
                <ul className="mt-4 space-y-1 border-t border-ivory/10 pt-3 text-sm">
                  {r.items.map((i, n) => (
                    <li key={n} className="flex justify-between gap-3">
                      <span>
                        {i.cantidad > 1 && `${i.cantidad} × `}
                        {i.nombre}
                        {i.opcion && ` (${i.opcion})`}
                        {i.incluye.length > 0 && <span className="block text-xs text-ivory/50">{i.incluye.join(' · ')}</span>}
                      </span>
                      <span className="whitespace-nowrap">{i.precio === null ? 'A cotizar' : money(i.precio * i.cantidad)}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 flex justify-between border-t border-ivory/10 pt-2 font-semibold">
                  <span>Total estimado</span> <span className="text-gold-200">{totalLabel(r)}</span>
                </p>
                {r.notas && <p className="mt-2 whitespace-pre-line text-sm italic text-ivory/65">“{r.notas}”</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={whatsappTo(r)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-emerald-500/12 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-300/30 hover:bg-emerald-500/20"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                  {r.estado === 'nueva' && <Action small tone="gold" onClick={() => setState(r, 'confirmada')}>Confirmar</Action>}
                  {r.estado === 'confirmada' && <Action small tone="ok" onClick={() => setState(r, 'completada')}>Marcar completada</Action>}
                  {(r.estado === 'nueva' || r.estado === 'confirmada') && (
                    <ConfirmAction small confirmText="¿Cancelar reserva?" onConfirm={() => setState(r, 'cancelada')}>Cancelar</ConfirmAction>
                  )}
                  {(r.estado === 'cancelada' || r.estado === 'completada') && (
                    <ConfirmAction small tone="danger" icon={<Trash2 className="h-3.5 w-3.5" />} confirmText="¿Eliminar?" onConfirm={() => remove(r)}>
                      Eliminar
                    </ConfirmAction>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </AdminShell>
  );
}
