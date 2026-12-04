import type { CSSProperties } from 'react';
import { colorHex } from '../../lib/colors';
import { visibleLength } from '../../lib/uuid';

interface Props {
  color: string;
  mensaje?: string;
  nombre?: string;
  /** Texto de ayuda cuando el mensaje aún está vacío (vista previa). */
  placeholder?: string;
  tape?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** Tamaño del texto relativo al Post-it (unidades cqw): se adapta a cualquier tamaño de nota. */
function messageSize(text: string): string {
  const n = visibleLength(text);
  if (n <= 30) return '11.5cqw';
  if (n <= 60) return '9.6cqw';
  if (n <= 90) return '8.4cqw';
  if (n <= 130) return '7.4cqw';
  return '6.4cqw';
}

export function PostIt({ color, mensaje = '', nombre = '', placeholder, tape = true, className = '', style }: Props) {
  const text = mensaje.trim() || placeholder || '';
  const isPlaceholder = !mensaje.trim() && !!placeholder;
  return (
    <div className={`postit aspect-square ${className}`} style={{ ...style, ['--tint' as string]: colorHex(color) }}>
      {tape && <span className="postit-tape" />}
      <div className="flex h-full w-full flex-col justify-between p-[9cqw] pt-[11cqw]">
        <p
          className={`font-hand leading-[1.08] break-words ${isPlaceholder ? 'opacity-40' : ''}`}
          style={{ fontSize: messageSize(text), overflowWrap: 'anywhere' }}
        >
          {text}
        </p>
        {nombre.trim() && (
          <p className="font-hand self-end text-right font-semibold leading-none text-[#5a3a2e]" style={{ fontSize: '7cqw' }}>
            — {nombre.trim()}
          </p>
        )}
      </div>
    </div>
  );
}
