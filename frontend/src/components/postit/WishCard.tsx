import { Download, LoaderCircle, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { downloadBlob } from '../../lib/adminApi';
import type { PublicMessage } from '../../lib/types';
import { cardFileName, renderWishCard, type CardEvent } from '../../lib/wishCard';

interface Props {
  note: Pick<PublicMessage, 'nombre' | 'mensaje' | 'color'>;
  event: CardEvent;
  /** Estilos de los botones, para que combinen con la pantalla donde aparecen. */
  primaryClass: string;
  secondaryClass: string;
}

/** Vista previa de la tarjeta del invitado con botones para guardarla o compartirla. */
export function WishCard({ note, event, primaryClass, secondaryClass }: Props) {
  const [card, setCard] = useState<{ file: File; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  // Clave estable: los objetos llegan nuevos con cada actualización en vivo.
  const key = JSON.stringify([note.nombre, note.mensaje, note.color, event]);

  useEffect(() => {
    let url = '';
    let cancelled = false;
    // Se genera antes del toque: el iPhone solo permite compartir como respuesta inmediata.
    renderWishCard(note, event)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setCard({ file: new File([blob], cardFileName(note.nombre), { type: 'image/png' }), url });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (failed) return null;
  if (!card) {
    return (
      <p className="flex items-center justify-center gap-2 py-4 text-sm opacity-70">
        <LoaderCircle className="h-4 w-4 animate-spin" /> Preparando tu tarjeta…
      </p>
    );
  }

  const canShare = navigator.canShare?.({ files: [card.file] }) ?? false;

  return (
    <div className="flex flex-col items-center gap-4">
      <img src={card.url} alt={`Tarjeta con el mensaje de ${note.nombre}`} className="w-52 rounded-2xl shadow-2xl" />
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" className={primaryClass} onClick={() => downloadBlob(card.file, card.file.name)}>
          <Download className="h-4 w-4" /> Descargar mi tarjeta
        </button>
        {canShare && (
          <button
            type="button"
            className={secondaryClass}
            // Cerrar el menú de compartir sin elegir nada no es un error.
            onClick={() => navigator.share({ files: [card.file] }).catch(() => undefined)}
          >
            <Share2 className="h-4 w-4" /> Compartir
          </button>
        )}
      </div>
    </div>
  );
}
