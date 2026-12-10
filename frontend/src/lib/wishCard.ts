import { APP_NAME } from './brand';
import { colorHex } from './colors';
import { loadCanvasFonts, shade, wrap } from './heartPng';
import { EVENT_TYPES, formatDate, THEMES, type EventType, type Theme } from './invitation';
import type { PublicMessage, WallBrand } from './types';

/** Datos del evento que decoran la tarjeta. */
export interface CardEvent {
  tipo: EventType;
  tema: Theme;
  titulo: string;
  encabezado: string;
  fecha: string;
}

/** Si el muro no tiene invitación, la tarjeta usa el nombre del evento y un diseño neutro. */
export function cardEvent(invitacion: WallBrand | null | undefined, nombreEvento: string): CardEvent {
  const tipo = invitacion?.tipo as EventType | undefined;
  const tema = invitacion?.tema as Theme | undefined;
  return {
    tipo: tipo && tipo in EVENT_TYPES ? tipo : 'otro',
    tema: tema && tema in THEMES ? tema : 'mariposa',
    titulo: invitacion?.titulo ?? nombreEvento,
    encabezado: invitacion?.encabezado ?? '',
    fecha: invitacion?.fecha ?? '',
  };
}

const DESIGN: Record<EventType, { frase: string; adornos: [string, string, string] }> = {
  boda: { frase: 'Con amor para los novios', adornos: ['💍', '🌸', '🤍'] },
  xv: { frase: 'Un deseo para tus XV', adornos: ['👑', '🦋', '✨'] },
  cumpleanos: { frase: '¡Feliz cumpleaños!', adornos: ['🎂', '🎈', '🎉'] },
  babyshower: { frase: 'Bienvenido con amor', adornos: ['🍼', '🧸', '☁️'] },
  bautizo: { frase: 'Una bendición para ti', adornos: ['🕊️', '✨', '🤍'] },
  graduacion: { frase: 'Por tu nueva etapa', adornos: ['🎓', '⭐', '✨'] },
  corporativo: { frase: 'Con nuestros mejores deseos', adornos: ['🥂', '⭐', '✨'] },
  otro: { frase: 'Con mis mejores deseos', adornos: ['✨', '💛', '🎉'] },
};

// Formato vertical, a la medida de los estados de WhatsApp.
const W = 1080;
const H = 1920;
const SERIF = '"Cormorant Garamond", serif';
const SANS = '"Manrope Variable", sans-serif';
const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

type Note = Pick<PublicMessage, 'nombre' | 'mensaje' | 'color'>;

/** Dibuja el Post-it de un invitado como tarjeta de recuerdo (PNG). */
export async function renderWishCard(note: Note, event: CardEvent): Promise<Blob> {
  await loadCanvasFonts();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const theme = THEMES[event.tema];
  const { frase, adornos } = DESIGN[event.tipo];

  const bg = ctx.createRadialGradient(W / 2, H * 0.42, 80, W / 2, H / 2, H * 0.62);
  bg.addColorStop(0, theme.bgAlt);
  bg.addColorStop(1, theme.bg);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Marco doble.
  ctx.strokeStyle = theme.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(44, 44, W - 88, H - 88);
  ctx.lineWidth = 1;
  ctx.strokeRect(60, 60, W - 120, H - 120);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const emoji = (char: string, x: number, y: number, size: number, angle = 0, alpha = 1) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#000';
    ctx.font = `${size}px ${EMOJI}`;
    ctx.fillText(char, 0, 0);
    ctx.restore();
  };
  emoji(adornos[0], W / 2, 230, 130);
  emoji(adornos[1], 180, 205, 70, -18);
  emoji(adornos[2], 900, 205, 70, 16);
  emoji(adornos[2], 150, 1720, 62, 12, 0.85);
  emoji(adornos[1], 930, 1720, 76, -14, 0.85);

  /** Escribe una línea centrada, reduciendo la letra si no cabe. */
  const line = (text: string, y: number, size: number, font: (s: number) => string, color: string, maxW = 880) => {
    ctx.fillStyle = color;
    let s = size;
    ctx.font = font(s);
    while (ctx.measureText(text).width > maxW && s > 20) ctx.font = font(--s);
    ctx.fillText(text, W / 2, y, maxW);
  };

  if (event.encabezado) {
    ctx.letterSpacing = '8px';
    line(event.encabezado.toUpperCase(), 365, 32, (s) => `600 ${s}px ${SANS}`, theme.accent);
    ctx.letterSpacing = '0px';
  }
  line(event.titulo, 465, 104, (s) => `italic 500 ${s}px ${SERIF}`, theme.ink);
  line(frase, 565, 48, (s) => `italic 500 ${s}px ${SERIF}`, theme.soft);

  drawPostIt(ctx, note, W / 2, 1105, 800);

  const date = formatDate(event.fecha);
  if (date) line(date.largo, 1620, 42, (s) => `500 ${s}px ${SERIF}`, theme.ink);
  line('♥', 1710, 34, (s) => `${s}px ${SERIF}`, theme.accent);
  line(`Hecho con ${APP_NAME}`, 1800, 28, (s) => `500 ${s}px ${SANS}`, theme.soft);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo generar la tarjeta'))), 'image/png'),
  );
}

function drawPostIt(ctx: CanvasRenderingContext2D, note: Note, x: number, y: number, side: number) {
  const half = side / 2;
  const pad = 70;
  const maxW = side - pad * 2;
  const maxH = side - 260;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-2.5 * Math.PI) / 180);

  ctx.shadowColor = 'rgba(0,0,0,.3)';
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 26;
  const g = ctx.createLinearGradient(-half, -half, half, half);
  g.addColorStop(0, shade(colorHex(note.color), 1.04));
  g.addColorStop(1, shade(colorHex(note.color), 0.94));
  ctx.fillStyle = g;
  ctx.fillRect(-half, -half, side, side);
  ctx.shadowColor = 'transparent';

  // Cinta adhesiva.
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.fillRect(-130, -half - 34, 260, 76);

  // La letra se ajusta para que el mensaje completo quepa.
  let size = 96;
  let lines: string[] = [];
  for (; size > 24; size -= 3) {
    ctx.font = `500 ${size}px Caveat, cursive`;
    lines = wrap(ctx, note.mensaje, maxW);
    if (lines.length * size * 1.15 <= maxH && lines.every((l) => ctx.measureText(l).width <= maxW)) break;
  }
  const lineH = size * 1.15;
  ctx.fillStyle = '#2b2620';
  const top = -40 - ((lines.length - 1) * lineH) / 2;
  lines.forEach((l, i) => ctx.fillText(l, 0, top + i * lineH, maxW));

  ctx.textAlign = 'right';
  ctx.fillStyle = '#4a4036';
  ctx.font = '600 54px Caveat, cursive';
  ctx.fillText(`— ${note.nombre}`, half - pad, half - 70, maxW);
  ctx.restore();
}

export function cardFileName(nombre: string) {
  const clean = nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `tarjeta-${clean || 'invitado'}.png`;
}
