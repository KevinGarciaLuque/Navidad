import { Eye, EyeOff, Heart, LockKeyhole, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { ChristmasBackdrop } from '../../components/ambient/ChristmasBackdrop';
import { Button } from '../../components/ui/Button';
import { adminApi } from '../../lib/adminApi';
import { adminSession, useAdminSession } from '../../lib/adminSession';

export function AdminLoginPage() {
  const session = useAdminSession();
  const location = useLocation();
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from;
  if (session) return <Navigate to={from && from.startsWith('/admin') ? from : '/admin'} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!correo.trim() || !password.trim()) return setError('Escribe tu correo y tu contraseña.');
    setBusy(true);
    setError(null);
    try {
      const { token, user } = await adminApi.login(correo.trim(), password.trim());
      adminSession.set(token, user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center px-5 py-12">
      <ChristmasBackdrop intensity={0.55} />
      <form onSubmit={submit} className="glass relative w-full max-w-md rounded-[2rem] p-8 sm:p-10" noValidate>
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-wine ring-1 ring-gold/40">
            <Heart className="h-8 w-8 fill-current text-gold-200" />
          </span>
          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.28em] text-gold-200/75">Conectar desde el Corazón</p>
          <h1 className="mt-2 font-display text-4xl leading-tight">Mis eventos</h1>
          <p className="mt-2 text-sm text-ivory/60">Invitaciones y muro de buenos deseos</p>
        </div>

        <label className="mb-4 block">
          <span className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-ivory/85">
            <Mail className="h-4 w-4 text-gold" /> Correo
          </span>
          <input
            className="input"
            type="email"
            autoComplete="username"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            placeholder="tucorreo@ejemplo.com"
            autoFocus
          />
        </label>
        <label className="mb-6 block">
          <span className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-ivory/85">
            <LockKeyhole className="h-4 w-4 text-gold" /> Contraseña
          </span>
          <span className="relative block">
            <input
              className="input pr-12"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute inset-y-0 right-3 flex items-center text-ivory/50 hover:text-ivory"
              aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </span>
        </label>

        {error && (
          <p role="alert" className="mb-5 rounded-2xl bg-rose-500/10 px-4 py-3 text-sm text-rose-200 ring-1 ring-rose-300/30">
            {error}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'Ingresando…' : 'Ingresar'}
        </Button>
        <Link to="/" className="mt-6 block text-center text-sm text-ivory/55 hover:text-gold-200">
          Volver al sitio
        </Link>
      </form>
    </div>
  );
}
