import { CalendarCheck, LogOut, Package, UserRound, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, Navigate, NavLink, useLocation } from 'react-router';
import { adminSession, useAdminSession } from '../../lib/adminSession';
import { Logo } from '../brand/Brand';
import { Toaster } from './ui';

/** Secciones que solo ve el dueño de la plataforma. */
const OWNER_LINKS = [
  { to: '/admin/reservas', label: 'Reservas', icon: CalendarCheck },
  { to: '/admin/catalogo', label: 'Catálogo', icon: Package },
  { to: '/admin/clientes', label: 'Clientes', icon: Users },
];

/** Estructura común del panel: exige sesión, muestra cabecera y avisos. */
export function AdminShell({ children, crumbs }: { children: ReactNode; crumbs?: ReactNode }) {
  const session = useAdminSession();
  const location = useLocation();
  if (!session) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;

  return (
    <div className="min-h-[100dvh] bg-[radial-gradient(ellipse_at_top,#4a2136_0%,#1d0f17_55%,#12080e_100%)]">
      <header className="sticky top-0 z-40 border-b border-gold/15 bg-forest/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-3 sm:gap-4 sm:px-6">
          <Link to="/admin" className="flex items-center gap-3">
            <Logo className="text-2xl sm:text-3xl" />
            <span className="hidden border-l border-gold/25 pl-3 text-[11px] uppercase tracking-[0.2em] text-gold-200/70 sm:block">
              Panel
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-1.5 text-sm sm:gap-3">
            {session.user.clienteId == null &&
              OWNER_LINKS.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  aria-label={l.label}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-full px-2 py-2 ring-1 ring-gold/30 transition sm:px-3 sm:py-1.5 ${
                      isActive ? 'bg-gold text-forest' : 'text-gold-200 hover:bg-ivory/10'
                    }`
                  }
                >
                  <l.icon className="h-4 w-4" /> <span className="hidden sm:inline">{l.label}</span>
                </NavLink>
              ))}
            <span className="hidden items-center gap-1.5 text-ivory/70 md:flex">
              <UserRound className="h-4 w-4" /> {session.user.nombre}
            </span>
            <button
              onClick={() => adminSession.clear()}
              aria-label="Salir"
              className="inline-flex items-center gap-1.5 rounded-full px-2 py-2 text-ivory/75 ring-1 ring-ivory/15 transition hover:bg-ivory/10 hover:text-ivory sm:px-3 sm:py-1.5"
            >
              <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Salir</span>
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
