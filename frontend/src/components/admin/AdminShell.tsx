import { Heart, LogOut, UserRound, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { adminSession, useAdminSession } from '../../lib/adminSession';
import { Toaster } from './ui';

/** Estructura común del panel: exige sesión, muestra cabecera y avisos. */
export function AdminShell({ children, crumbs }: { children: ReactNode; crumbs?: ReactNode }) {
  const session = useAdminSession();
  const location = useLocation();
  if (!session) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;

  return (
    <div className="min-h-[100dvh] bg-[radial-gradient(ellipse_at_top,#14402f_0%,#081f19_55%,#04120e_100%)]">
      <header className="sticky top-0 z-40 border-b border-gold/15 bg-forest/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
          <Link to="/admin" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-wine ring-1 ring-gold/40">
              <Heart className="h-6 w-6 fill-current text-gold-200" />
            </span>
            <span className="hidden leading-tight sm:block">
              <span className="block font-display text-xl text-ivory">Conectar desde el Corazón</span>
              <span className="block text-[11px] uppercase tracking-[0.2em] text-gold-200/70">Panel administrativo</span>
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-3 text-sm">
            {session.user.clienteId == null && (
              <Link
                to="/admin/clientes"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-gold-200 ring-1 ring-gold/30 transition hover:bg-ivory/10"
              >
                <Users className="h-4 w-4" /> Clientes
              </Link>
            )}
            <span className="hidden items-center gap-1.5 text-ivory/70 md:flex">
              <UserRound className="h-4 w-4" /> {session.user.nombre}
            </span>
            <button
              onClick={() => adminSession.clear()}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-ivory/75 ring-1 ring-ivory/15 transition hover:bg-ivory/10 hover:text-ivory"
            >
              <LogOut className="h-4 w-4" /> Salir
            </button>
          </div>
        </div>
        {crumbs && <div className="mx-auto max-w-7xl px-4 pb-3 text-sm text-ivory/60 sm:px-6">{crumbs}</div>}
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      <Toaster />
    </div>
  );
}
