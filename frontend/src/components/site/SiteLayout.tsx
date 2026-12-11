import { ArrowUpRight, Menu, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useCart } from '../../lib/cart';
import { PHOTOGRAPHY_URL } from '../../lib/rental';
import { VoilaLogo } from './VoilaLogo';

const LINKS = [
  { to: '/', label: 'Inicio' },
  { to: '/mobiliario', label: 'Mobiliario' },
  { to: '/audio-y-show', label: 'Audio y show' },
  { to: '/combos', label: 'Combos' },
  { href: PHOTOGRAPHY_URL, label: 'Fotografía' },
  { to: '/invitaciones', label: 'Invitaciones digitales' },
];

const linkClass = 'flex items-center gap-1 whitespace-nowrap rounded-full px-4 py-3 font-semibold transition lg:px-3.5 lg:py-2 lg:text-sm';
const idle = 'text-ivory/70 hover:text-ivory';

export function SiteHeader() {
  const count = useCart().length;
  const { pathname } = useLocation();
  // En el celular el menú se abre con un botón; se recuerda en qué página se abrió para cerrarlo al navegar.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const close = () => setOpenOn(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenOn(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="voila sticky top-0 z-40 border-b border-gold/15 bg-forest/95 text-ivory backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5 sm:px-5 lg:py-3">
        <Link to="/" aria-label="Voilà, ir al inicio" onClick={close} className="mr-auto">
          <VoilaLogo className="text-4xl" />
        </Link>
        <nav
          id="menu-sitio"
          className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-full max-h-[75dvh] flex-col gap-1 overflow-y-auto border-b border-gold/20 bg-forest p-3 shadow-2xl lg:static lg:mr-auto lg:flex lg:max-h-none lg:flex-row lg:overflow-visible lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
          aria-label="Secciones"
        >
          {LINKS.map((l) =>
            l.href ? (
              <a key={l.label} href={l.href} target="_blank" rel="noreferrer" onClick={close} className={`${linkClass} ${idle}`}>
                {l.label} <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            ) : (
              <NavLink
                key={l.label}
                to={l.to!}
                end
                onClick={close}
                className={({ isActive }) => `${linkClass} ${isActive ? 'bg-gold text-forest' : idle}`}
              >
                {l.label}
              </NavLink>
            ),
          )}
        </nav>
        <Link
          to="/reservar"
          onClick={close}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold text-gold-200 ring-1 ring-gold/40 transition hover:bg-ivory/10"
        >
          <ShoppingBag className="h-4 w-4" /> Mi reserva
          {count > 0 && <span className="rounded-full bg-gold px-2 py-0.5 text-xs text-forest">{count}</span>}
        </Link>
        <button
          type="button"
          onClick={() => setOpenOn(open ? null : pathname)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-gold-200 ring-1 ring-gold/40 lg:hidden"
          aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={open}
          aria-controls="menu-sitio"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-gold/15 px-5 py-12 text-center">
      <VoilaLogo className="text-5xl" tagline />
      <p className="mt-6 flex flex-wrap justify-center gap-5 text-sm text-ivory/55">
        <Link to="/invitaciones" className="hover:text-gold-200">Invitaciones digitales</Link>
        <a href={PHOTOGRAPHY_URL} target="_blank" rel="noreferrer" className="hover:text-gold-200">Fotografía</a>
        <Link to="/admin" className="hover:text-gold-200">Ingresar</Link>
      </p>
    </footer>
  );
}

export function SiteLayout({ children, title }: { children: ReactNode; title: string }) {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = title;
  }, [title]);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  return (
    <div className="voila flex min-h-[100dvh] flex-col bg-forest text-ivory">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
