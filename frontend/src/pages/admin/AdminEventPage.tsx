import { ChevronLeft, History, Inbox, LayoutDashboard, Mail, Settings2, Share2, UserCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { AdminShell } from '../../components/admin/AdminShell';
import { ConfigPanel } from '../../components/admin/event/ConfigPanel';
import { ControlPanel } from '../../components/admin/event/ControlPanel';
import { GuestsPanel } from '../../components/admin/event/GuestsPanel';
import { InvitationEditor } from '../../components/admin/event/InvitationEditor';
import { SharePanel } from '../../components/admin/event/SharePanel';
import { LogPanel } from '../../components/admin/event/LogPanel';
import { ModerationPanel } from '../../components/admin/event/ModerationPanel';
import { Action, Card, EventBadge } from '../../components/admin/ui';
import { useAdminChannel } from '../../hooks/useAdminChannel';
import { adminApi } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import { APP_NAME } from '../../lib/brand';
import type { Invitation } from '../../lib/invitation';
import { toast } from '../../lib/toast';
import type { AdminMessage, EventDetail, PublicMessage } from '../../lib/types';

type Tab = 'invitacion' | 'compartir' | 'invitados' | 'control' | 'moderacion' | 'config' | 'historial';

export function AdminEventPage() {
  const id = Number(useParams().id);
  const [params, setParams] = useSearchParams();
  const setTab = (t: Tab) => setParams({ tab: t }, { replace: true });
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  useEffect(() => {
    // Se carga una sola vez: recargarla con cada mensaje pisaría lo que se está editando.
    adminApi.invitation(id).then((r) => setInvitation(r.invitation)).catch(() => undefined);
  }, [id]);

  const [detail, setDetail] = useState<EventDetail | null>(null);
  const [heart, setHeart] = useState<PublicMessage[]>([]);
  const [messages, setMessages] = useState<AdminMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const loading = useRef(false);
  const again = useRef(false);

  const refresh = useCallback(async () => {
    // Si llegan muchos cambios seguidos, se hace una sola recarga más al terminar la actual.
    if (loading.current) {
      again.current = true;
      return;
    }
    loading.current = true;
    try {
      const [d, s, m] = await Promise.all([adminApi.detail(id), adminApi.state(id), adminApi.messages(id)]);
      setDetail(d);
      setHeart(s.messages);
      setMessages(m.messages);
      setError(null);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404 ? 'Este evento no existe.' : err instanceof Error ? err.message : 'Error');
    } finally {
      loading.current = false;
      if (again.current) {
        again.current = false;
        void refresh();
      }
    }
  }, [id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const { connected, presence } = useAdminChannel(Number.isInteger(id) ? id : undefined, {
    onChange: refresh,
    onReceived: (m) => {
      if (m.estado === 'pendiente') toast(`Nuevo mensaje de ${m.nombre} por revisar`, 'info');
    },
  });

  const patchMessage = useCallback((m: AdminMessage) => {
    setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, ...m } : x)));
  }, []);

  // Título de la pestaña con pendientes: útil si el moderador está en otra ventana.
  useEffect(() => {
    const p = detail?.stats.pendientes ?? 0;
    document.title = `${p ? `(${p}) ` : ''}${detail?.event.nombre ?? 'Evento'} · Panel`;
    return () => {
      document.title = APP_NAME;
    };
  }, [detail]);

  const crumbs = (
    <Link to="/admin" className="inline-flex items-center gap-1 hover:text-gold-200">
      <ChevronLeft className="h-4 w-4" /> Todos los eventos
    </Link>
  );

  if (error && !detail) {
    return (
      <AdminShell crumbs={crumbs}>
        <Card>
          <p className="py-10 text-center text-lg">{error}</p>
          <div className="flex justify-center">
            <Action onClick={() => void refresh()}>Reintentar</Action>
          </div>
        </Card>
      </AdminShell>
    );
  }

  if (!detail) {
    return (
      <AdminShell crumbs={crumbs}>
        <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
          <div className="glass h-[520px] animate-pulse rounded-3xl" />
          <div className="glass h-[520px] animate-pulse rounded-3xl" />
        </div>
      </AdminShell>
    );
  }

  const isInvitation = !!detail.invitacion;
  const tab = (params.get('tab') as Tab) || (isInvitation ? 'invitacion' : 'control');
  const tabs: { id: Tab; label: string; icon: typeof Inbox; badge?: number }[] = [
    ...(isInvitation
      ? [
          { id: 'invitacion' as const, label: 'Invitación', icon: Mail },
          { id: 'compartir' as const, label: 'Compartir', icon: Share2 },
          { id: 'invitados' as const, label: 'Invitados', icon: UserCheck },
        ]
      : []),
    { id: 'control', label: isInvitation ? 'Corazón' : 'Control', icon: LayoutDashboard },
    { id: 'moderacion', label: 'Mensajes', icon: Inbox, badge: detail.stats.pendientes },
    { id: 'config', label: 'Configuración', icon: Settings2 },
    { id: 'historial', label: 'Historial', icon: History },
  ];

  return (
    <AdminShell crumbs={crumbs}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-sm tracking-wider text-gold-200/85">{detail.event.codigo}</span>
            <EventBadge estado={detail.event.estado} />
            {invitation && (
              <span className="text-xs text-ivory/60">{invitation.publicada ? 'Invitación publicada' : 'Invitación en borrador'}</span>
            )}
          </div>
          <h1 className="mt-1 font-display text-3xl leading-tight sm:text-5xl">{detail.event.nombre}</h1>
        </div>
      </div>

      <nav className="mb-6 flex flex-wrap gap-1 rounded-3xl bg-forest-900/50 p-1.5 ring-1 ring-ivory/10 sm:inline-flex" role="tablist">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition sm:px-4 ${
                tab === t.id ? 'bg-gold text-forest' : 'text-ivory/70 hover:text-ivory'
              }`}
            >
              <Icon className="h-4 w-4" /> {t.label}
              {!!t.badge && (
                <span className={`rounded-full px-1.5 text-xs ${tab === t.id ? 'bg-forest text-gold-200' : 'bg-amber-400 text-forest'}`}>
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* El editor queda montado (oculto) para no perder cambios al revisar otra pestaña. */}
      {invitation && (
        <div hidden={tab !== 'invitacion'}>
          <InvitationEditor
            invitation={invitation}
            onSaved={(i) => {
              setInvitation(i);
              void refresh();
            }}
          />
        </div>
      )}
      {invitation && tab === 'compartir' && <SharePanel invitation={invitation} codigo={detail.event.codigo} />}
      {isInvitation && tab === 'invitados' && <GuestsPanel eventId={detail.event.id} />}
      {tab === 'control' && (
        <ControlPanel detail={detail} messages={heart} presence={presence} connected={connected} onChanged={refresh} />
      )}
      {tab === 'moderacion' && <ModerationPanel detail={detail} messages={messages} onChanged={refresh} onPatch={patchMessage} />}
      {tab === 'config' && <ConfigPanel detail={detail} onChanged={refresh} />}
      {tab === 'historial' && <LogPanel eventId={detail.event.id} version={version} />}
    </AdminShell>
  );
}
