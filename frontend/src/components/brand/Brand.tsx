import { APP_NAME } from '../../lib/brand';

/** Mariposa del logotipo: dos alas simétricas en degradado dorado y rosa. */
export function LogoMark({ className = '' }: { className?: string }) {
  const wing = 'M31 33C27 17 12 6 5 11c-5 5-1 19 8 23-8 2-9 13-2 18 8 4 17-4 20-14z';
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="alaGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F6E39E" />
          <stop offset="0.5" stopColor="#D4AF37" />
          <stop offset="1" stopColor="#E5A0AE" />
        </linearGradient>
      </defs>
      <path d={wing} fill="url(#alaGrad)" />
      <path d={wing} fill="url(#alaGrad)" transform="matrix(-1 0 0 1 64 0)" />
      <path d="M32 24v26M32 25c-1-6-4-10-8-12M32 25c1-6 4-10 8-12" stroke="#F6E39E" strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className="h-[1.15em] w-[1.15em]" />
      <span className="text-gilded font-display italic leading-none">{APP_NAME}</span>
    </span>
  );
}

/** Pequeño corazón dorado ornamental entre líneas. */
export function Ornament({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-4 ${className}`} aria-hidden>
      <span className="hairline-gold w-16 sm:w-24" />
      <svg viewBox="0 0 24 22" className="h-4 w-4 text-gold">
        <path fill="currentColor" d="M12 21.4 10.6 20C5.4 15.4 2 12.3 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.4 22 8.5c0 3.8-3.4 6.9-8.6 11.5L12 21.4z" />
      </svg>
      <span className="hairline-gold w-16 sm:w-24" />
    </div>
  );
}
