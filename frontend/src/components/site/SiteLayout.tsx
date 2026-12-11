import { ArrowUpRight, ShoppingBag } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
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

const linkClass = 'whitespace-nowrap rounded-full px-2.5 py-1.5 text-[13px] font-semibold transition sm:px-3.5 sm:py-2 sm:text-sm';

export function SiteHeader() {
  const count = useCart().length;
  return (
    <header className="voila sticky top-0 z-40 border-b border-gold/15 bg-forest/90 text-ivory backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 px-4 py-3 sm:px-5">
        <Link to="/" aria-label="Voilà, ir al inicio">
          <VoilaLogo className="text-4xl" />
        </Link>
        <nav
          className="order-3 mt-2 flex w-full flex-wrap justify-center gap-x-0.5 gap-y-1 lg:order-none lg:mt-0 lg:w-auto lg:flex-nowrap"
          aria-label="Secciones"
        >
          {LINKS.map((l) =>
            l.href ? (
              <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className={`${linkClass} inline-flex items-center gap-1 text-ivory/70 hover:text-ivory`}>
                {l.label} <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            ) : (
              <NavLink
                key={l.label}
                to={l.to!}
                end
                className={({ isActive }) => `${linkClass} ${isActive ? 'bg-gold text-forest' : 'text-ivory/70 hover:text-ivory'}`}
              >
                {l.label}
              </NavLink>
            ),
          )}
        </nav>
        <Link
          to="/reservar"
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold text-gold-200 ring-1 ring-gold/40 transition hover:bg-ivory/10"
        >
          <ShoppingBag className="h-4 w-4" /> Mi reserva
          {count > 0 && <span className="rounded-full bg-gold px-2 py-0.5 text-xs text-forest">{count}</span>}
        </Link>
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
