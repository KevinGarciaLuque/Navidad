import { colorHex } from './colors';
import { CONTENT } from './content';
import { computeHeartLayout } from './heart';
import type { PublicMessage } from './types';

/**
 * Dibuja el corazón final en alta resolución (PNG) para conservarlo o imprimirlo.
 * Se dibuja directamente en un canvas, sin capturar la pantalla: el resultado es nítido
 * y no depende del tamaño de la ventana del administrador.
 */
export async function renderHeartPng(
  opts: {
    capacidad: number;
    messages: PublicMessage[];
    nombre: string;
    size?: number;
    withText?: boolean;
    /** Para el muro de una invitación: reemplaza los textos navideños. */
    brand?: { titulo: string; encabezado: string } | null;
  },
): Promise<Blob> {
  const W = opts.size ?? 3000;
  const H = Math.round(W * 1.12);
  // Cada variante (peso/estilo) se descarga por separado: hay que pedir exactamente las que se dibujan.
  await Promise.all(
    [
      '500 40px "Cormorant Garamond"',
      'italic 500 40px "Cormorant Garamond"',
      '500 40px Caveat',
      '600 40px Caveat',
      '500 40px "Manrope Variable"',
      '600 40px "Manrope Variable"',
    ].map((f) => document.fonts.load(f, 'Corazón áéíóú')),
  ).catch(() => undefined);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Fondo verde pino con viñeta.
  const bg = ctx.createRadialGradient(W / 2, H * 0.45, W * 0.05, W / 2, H * 0.5, W * 0.85);
  bg.addColorStop(0, '#1a4a39');
  bg.addColorStop(0.55, '#0c2a21');
  bg.addColorStop(1, '#04120e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Encabezado.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(241,220,154,.8)';
  ctx.font = `600 ${W * 0.0125}px "Manrope Variable", sans-serif`;
  ctx.letterSpacing = `${W * 0.004}px`;
  const { brand } = opts;
  ctx.fillText(brand ? brand.encabezado.toUpperCase() : `${CONTENT.institucion.toUpperCase()}  ·  ${CONTENT.departamento.toUpperCase()}`, W / 2, H * 0.055);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = '#fff8e7';
  ctx.font = `500 ${W * 0.048}px "Cormorant Garamond", serif`;
  ctx.fillText(brand?.titulo ?? CONTENT.titulo, W / 2, H * 0.105);
  ctx.fillStyle = 'rgba(255,248,231,.6)';
  ctx.font = `italic 500 ${W * 0.019}px "Cormorant Garamond", serif`;
  // Subtítulo: el nombre del evento, salvo que repita el título.
  const sub = brand
    ? 'Con todos nuestros buenos deseos'
    : opts.nombre.toLowerCase().includes(CONTENT.titulo.toLowerCase())
      ? CONTENT.subtitulo
      : opts.nombre;
  ctx.fillText(sub, W / 2, H * 0.135);

  // Corazón.
  const layout = computeHeartLayout(opts.capacidad);
  const area = { x: W * 0.06, y: H * 0.16, w: W * 0.88, h: H * 0.72 };
  const scale = Math.min(area.w / layout.bounds.width, area.h / layout.bounds.height) * 0.96;
  const cx = area.x + area.w / 2;
  const cy = area.y + area.h / 2;
  const side = layout.cell * scale * 0.9;
  const byPos = new Map(opts.messages.filter((m) => m.posicion !== null).map((m) => [m.posicion!, m]));

  for (const s of layout.slots) {
    const msg = byPos.get(s.index);
    ctx.save();
    ctx.translate(cx + s.x * scale, cy + s.y * scale);
    ctx.rotate((s.rotation * Math.PI) / 180);
    const half = side / 2;
    if (!msg) {
      ctx.strokeStyle = 'rgba(255,248,231,.16)';
      ctx.setLineDash([side * 0.04, side * 0.04]);
      ctx.lineWidth = Math.max(1, side * 0.012);
      ctx.fillStyle = 'rgba(255,248,231,.04)';
      ctx.fillRect(-half, -half, side, side);
      ctx.strokeRect(-half, -half, side, side);
    } else {
      ctx.shadowColor = 'rgba(0,0,0,.45)';
      ctx.shadowBlur = side * 0.12;
      ctx.shadowOffsetY = side * 0.05;
      const g = ctx.createLinearGradient(-half, -half, half, half);
      g.addColorStop(0, shade(colorHex(msg.color), 1.04));
      g.addColorStop(1, shade(colorHex(msg.color), 0.94));
      ctx.fillStyle = g;
      ctx.fillRect(-half, -half, side, side);
      ctx.shadowColor = 'transparent';
      // Cinta adhesiva.
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      ctx.fillRect(-side * 0.18, -half - side * 0.045, side * 0.36, side * 0.11);
      if (opts.withText !== false && side > 60) drawNoteText(ctx, msg, side);
    }
    ctx.restore();
  }

  // Pie.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f1dc9a';
  ctx.font = `italic 500 ${W * 0.026}px "Cormorant Garamond", serif`;
  ctx.fillText(brand ? 'Muchos deseos. Un solo corazón.' : 'Muchos gestos. Un solo corazón.', W / 2, H * 0.935);
  ctx.fillStyle = 'rgba(255,248,231,.5)';
  ctx.font = `500 ${W * 0.011}px "Manrope Variable", sans-serif`;
  ctx.fillText(`${opts.messages.length} mensajes${brand ? '' : ` · ${CONTENT.temporada}`}`, W / 2, H * 0.965);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo generar la imagen'))), 'image/png'),
  );
}

function drawNoteText(ctx: CanvasRenderingContext2D, msg: PublicMessage, side: number) {
  const pad = side * 0.1;
  const maxW = side - pad * 2;
  const nameSize = side * 0.075;
  let size = side * 0.11;
  let lines: string[] = [];
  const maxH = side - pad * 2 - nameSize * 1.8;
  // Reduce la letra hasta que el mensaje quepa.
  for (; size > side * 0.05; size *= 0.9) {
    ctx.font = `500 ${size}px Caveat, cursive`;
    lines = wrap(ctx, msg.mensaje, maxW);
    if (lines.length * size * 1.12 <= maxH) break;
  }
  const maxLines = Math.max(1, Math.floor(maxH / (size * 1.12)));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…';
  }
  ctx.fillStyle = '#2b2620';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => ctx.fillText(l, -side / 2 + pad, -side / 2 + pad + i * size * 1.12));
  ctx.font = `600 ${nameSize}px Caveat, cursive`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = '#4a4036';
  ctx.fillText(`— ${msg.nombre}`, side / 2 - pad, side / 2 - pad * 0.8, maxW);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\n+/)) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width <= maxW || !line) line = test;
      else {
        out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
