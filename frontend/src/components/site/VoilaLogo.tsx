import { BRAND, BRAND_TAGLINE } from '../../lib/rental';

/** Logotipo como en los uniformes: cursiva color champaña y, opcional, el lema debajo. */
export function VoilaLogo({ className = '', tagline = false }: { className?: string; tagline?: boolean }) {
  return (
    <span className={`inline-flex flex-col items-center leading-none ${className}`}>
      <span className="font-voila italic text-gold-200">{BRAND}</span>
      {tagline && <span className="mt-[0.35em] font-sans text-[max(0.14em,0.75rem)] tracking-wide text-gold-200/85">{BRAND_TAGLINE}</span>}
    </span>
  );
}
