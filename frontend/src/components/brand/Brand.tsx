import logo from '../../assets/hospital-maria.png';
import { CONTENT } from '../../lib/content';

/** Logo del Hospital María sobre una placa marfil (el logo original es a color sobre blanco). */
export function HospitalLogo({ className = '' }: { className?: string }) {
  return (
    <div className={`inline-flex items-center rounded-2xl bg-ivory px-4 py-2.5 shadow-[0_10px_30px_-12px_rgba(0,0,0,.6)] ring-1 ring-gold/40 ${className}`}>
      <img src={logo} alt="Hospital María — Especialidades Pediátricas" className="h-full w-auto object-contain" />
    </div>
  );
}

export function BrandLine({ className = '' }: { className?: string }) {
  return (
    <p className={`text-[0.7rem] font-semibold uppercase tracking-[0.32em] text-gold-200/80 ${className}`}>
      {CONTENT.institucion} <span className="mx-2 text-gold/60">|</span> {CONTENT.departamento}
    </p>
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
