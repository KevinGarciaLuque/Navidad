import { KeyRound, Plus, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router';
import { AdminShell } from '../../components/admin/AdminShell';
import { Action, Card, ConfirmAction, Field } from '../../components/admin/ui';
import { DateInput } from '../../components/admin/DateTimeField';
import { adminApi, type Client } from '../../lib/adminApi';
import { useAdminSession } from '../../lib/adminSession';
import { toast, toastError } from '../../lib/toast';

/** Contraseña fácil de dictar por teléfono (sin letras que se confundan). */
function randomPassword() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => abc[b % abc.length]).join('');
}

export function AdminClientsPage() {
  const session = useAdminSession();
  const [clients, setClients] = useState<Client[] | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(
    () => adminApi.clients().then((r) => setClients(r.clients)).catch((e) => toastError(e, 'No se pudieron cargar los clientes')),
    [],
  );
  const platform = !!session && session.user.clienteId == null;
  useEffect(() => {
    if (platform) void load();
  }, [load, platform]);

  if (session && !platform) return <Navigate to="/admin" replace />;

  return (
    <AdminShell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-200/75">Tu negocio</p>
          <h1 className="font-display text-4xl sm:text-5xl">Clientes</h1>
        </div>
        {!creating && (
          <Action tone="gold" icon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>Nuevo cliente</Action>
        )}
      </div>

      {creating && (
        <CreateClient
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            void load();
          }}
        />
      )}

      {clients === null ? (
        <div className="glass h-40 animate-pulse rounded-3xl" />
      ) : !clients.length ? (
        <Card>
          <div className="py-8 text-center">
            <Users className="mx-auto h-10 w-10 text-gold" />
            <p className="mt-3 font-display text-3xl">Aún no tienes clientes</p>
            <p className="mt-1 text-ivory/60">Crea uno y entrégale su correo y contraseña para que arme su invitación.</p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {clients.map((c) => (
            <ClientCard key={c.id} client={c} onChanged={load} />
          ))}
        </div>
      )}
    </AdminShell>
  );
}

function ClientCard({ client, onChanged }: { client: Client; onChanged: () => void }) {
  const [max, setMax] = useState(client.maxEventos);
  const [vence, setVence] = useState(client.venceEl ?? '');
  const [newPassword, setNewPassword] = useState<string | null>(null);
  const changed = max !== client.maxEventos || vence !== (client.venceEl ?? '');
  const today = new Date().toLocaleDateString('en-CA');
  const expired = !!client.venceEl && client.venceEl < today;

  const update = async (patch: Parameters<typeof adminApi.updateClient>[1], ok: string) => {
    try {
      await adminApi.updateClient(client.id, patch);
      toast(ok);
      onChanged();
      return true;
    } catch (err) {
      toastError(err);
      return false;
    }
  };

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-display text-2xl">{client.nombre}</h2>
          <p className="truncate text-sm text-ivory/60">{client.correo}{client.telefono && ` · ${client.telefono}`}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${
            client.estado === 'suspendido' || expired ? 'bg-rose-500/15 text-rose-200 ring-rose-300/40' : 'bg-emerald-500/15 text-emerald-200 ring-emerald-300/40'
          }`}
        >
          {client.estado === 'suspendido' ? 'Suspendido' : expired ? 'Vencido' : 'Activo'}
        </span>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <Field label={`Eventos (usa ${client.eventos})`}>
          <input type="number" min={1} max={500} className="input" value={max} onChange={(e) => setMax(Number(e.target.value))} />
        </Field>
        <Field label="Vence el">
          <DateInput value={vence} onChange={setVence} />
        </Field>
      </div>
      {newPassword && (
        <p className="mt-3 rounded-2xl bg-gold/15 px-4 py-3 text-sm ring-1 ring-gold/40">
          Contraseña nueva: <strong className="select-all font-mono">{newPassword}</strong>. Cópiala ahora, no se volverá a mostrar.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {changed && (
          <Action small tone="gold" onClick={() => void update({ maxEventos: max, venceEl: vence || null }, 'Plan actualizado')}>Guardar plan</Action>
        )}
        <ConfirmAction
          small
          icon={<KeyRound className="h-4 w-4" />}
          confirmText="¿Cambiar la contraseña?"
          onConfirm={() => {
            const password = randomPassword();
            void update({ password }, 'Contraseña cambiada').then((ok) => ok && setNewPassword(password));
          }}
        >
          Nueva contraseña
        </ConfirmAction>
        {client.estado === 'activo' ? (
          <ConfirmAction small tone="danger" confirmText="¿Suspender?" onConfirm={() => void update({ estado: 'suspendido' }, 'Cliente suspendido')}>
            Suspender
          </ConfirmAction>
        ) : (
          <Action small tone="ok" onClick={() => void update({ estado: 'activo' }, 'Cliente reactivado')}>Reactivar</Action>
        )}
      </div>
    </Card>
  );
}

function CreateClient({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [f, setF] = useState({ nombre: '', telefono: '', correo: '', password: randomPassword(), maxEventos: 1, venceEl: '' });
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminApi.createClient({ ...f, venceEl: f.venceEl || null });
      toast('Cliente creado. Entrégale su correo y contraseña.');
      onCreated();
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Nuevo cliente" className="mb-5">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre">
            <input className="input" value={f.nombre} onChange={(e) => set({ nombre: e.target.value })} required maxLength={120} autoFocus />
          </Field>
          <Field label="Teléfono (opcional)">
            <input className="input" value={f.telefono} onChange={(e) => set({ telefono: e.target.value })} maxLength={30} />
          </Field>
          <Field label="Correo de acceso">
            <input className="input" type="email" value={f.correo} onChange={(e) => set({ correo: e.target.value })} required />
          </Field>
          <Field label="Contraseña" hint="Cópiala antes de guardar para enviársela.">
            <input className="input font-mono" value={f.password} onChange={(e) => set({ password: e.target.value })} required minLength={10} />
          </Field>
          <Field label="Eventos incluidos">
            <input className="input" type="number" min={1} max={500} value={f.maxEventos} onChange={(e) => set({ maxEventos: Number(e.target.value) })} />
          </Field>
          <Field label="Acceso hasta (opcional)" hint="Vacío = sin vencimiento.">
            <DateInput value={f.venceEl} onChange={(venceEl) => set({ venceEl })} />
          </Field>
        </div>
        <div className="flex justify-end gap-3">
          <Action onClick={onClose}>Cancelar</Action>
          <Action type="submit" tone="gold" busy={busy}>Crear cliente</Action>
        </div>
      </form>
    </Card>
  );
}
