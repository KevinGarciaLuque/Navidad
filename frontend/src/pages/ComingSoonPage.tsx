import { Link } from 'react-router';
import { ChristmasBackdrop } from '../components/ambient/ChristmasBackdrop';
import { HospitalLogo } from '../components/brand/Brand';

/** Página temporal mientras se construyen las siguientes fases. */
export function ComingSoonPage({ title }: { title: string }) {
  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center gap-6 px-6 text-center">
      <ChristmasBackdrop intensity={0.6} />
      <HospitalLogo className="h-14" />
      <h1 className="font-display text-5xl">{title}</h1>
      <p className="text-ivory/60">Esta sección se habilita en la siguiente fase del proyecto.</p>
      <Link to="/" className="text-sm font-semibold text-gold-200 underline-offset-4 hover:underline">
        Volver al inicio
      </Link>
    </div>
  );
}

export function NotFoundPage() {
  return <ComingSoonPage title="Página no encontrada" />;
}
