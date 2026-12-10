import { Link } from 'react-router';
import { Backdrop } from '../components/ambient/Backdrop';
import { Logo } from '../components/brand/Brand';

export function NotFoundPage() {
  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center gap-6 px-6 text-center">
      <Backdrop />
      <Logo className="relative text-4xl" />
      <h1 className="relative font-display text-5xl">Página no encontrada</h1>
      <Link to="/" className="relative text-sm font-semibold text-gold-200 underline-offset-4 hover:underline">
        Volver al inicio
      </Link>
    </div>
  );
}
