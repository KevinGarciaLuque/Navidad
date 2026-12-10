import { Volume2, VolumeX } from 'lucide-react';
import { motion } from 'motion/react';
import { HospitalLogo } from '../brand/Brand';

interface Props {
  onStart: (withSound: boolean) => void;
  /** Nombre de los festejados cuando es el muro de una invitación. */
  titulo?: string;
}

/**
 * Pantalla inicial del auditorio. Los navegadores solo permiten reproducir sonido después
 * de una interacción: este botón la provee y, de paso, activa la pantalla completa.
 */
export function AudioGate({ onStart, titulo }: Props) {
  return (
    <motion.div
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-[3vh] bg-forest/85 text-center backdrop-blur-md"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 1.2 } }}
    >
      {!titulo && <HospitalLogo className="h-[8vh]" />}
      <h1 className="font-display text-[7vh] leading-none">
        {titulo ? <span className="text-gilded italic">{titulo}</span> : <>Conectar desde <span className="text-gilded italic">el Corazón</span></>}
      </h1>
      <p className="max-w-[60vh] text-[2vh] text-ivory/70">
        Pantalla grande del corazón. Activa el sonido para acompañar cada mensaje con campanas, latidos y música.
      </p>
      <div className="mt-[2vh] flex items-center gap-[2vh]">
        <button
          onClick={() => onStart(true)}
          autoFocus
          className="inline-flex items-center gap-[1.2vh] rounded-full bg-[linear-gradient(135deg,#f6e39e,#d4af37_45%,#b8902a)] px-[4vh] py-[1.8vh] text-[2.2vh] font-semibold text-forest shadow-[0_2vh_5vh_-1.5vh_rgba(212,175,55,.7)] hover:brightness-110"
        >
          <Volume2 className="h-[2.6vh] w-[2.6vh]" /> Activar sonido y comenzar
        </button>
        <button
          onClick={() => onStart(false)}
          className="inline-flex items-center gap-[1vh] rounded-full px-[3vh] py-[1.8vh] text-[1.8vh] text-ivory/70 ring-1 ring-ivory/20 hover:text-ivory"
        >
          <VolumeX className="h-[2.2vh] w-[2.2vh]" /> Sin sonido
        </button>
      </div>
    </motion.div>
  );
}
