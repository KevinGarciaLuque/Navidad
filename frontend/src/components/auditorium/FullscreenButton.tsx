import { Maximize, Minimize } from 'lucide-react';
import { useEffect, useState } from 'react';

export function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen?.().catch(() => undefined);
}

/** Botón discreto: se oculta junto con el cursor cuando nadie mueve el ratón. */
export function FullscreenButton({ visible }: { visible: boolean }) {
  const [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  return (
    <button
      onClick={toggleFullscreen}
      title={full ? 'Salir de pantalla completa (F)' : 'Pantalla completa (F)'}
      aria-label={full ? 'Salir de pantalla completa' : 'Pantalla completa'}
      className={`rounded-full p-[1vh] text-ivory/70 ring-1 ring-ivory/15 transition-opacity duration-700 hover:text-ivory ${visible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
    >
      {full ? <Minimize className="h-[2.2vh] w-[2.2vh]" /> : <Maximize className="h-[2.2vh] w-[2.2vh]" />}
    </button>
  );
}
