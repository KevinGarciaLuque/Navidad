import { Particles } from '../invitation/Decor';

/** Fondo ciruela con destellos dorados, común a las páginas oscuras. */
export function Backdrop({ className = '' }: { className?: string }) {
  return (
    <div className={`pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,#4a2136_0%,#1d0f17_55%,#12080e_100%)] ${className}`} aria-hidden>
      <Particles theme="noche" />
    </div>
  );
}
