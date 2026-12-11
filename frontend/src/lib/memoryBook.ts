import { renderHeartPng } from './heartPng';
import { THEMES } from './invitation';
import type { PublicMessage } from './types';
import { renderWishCard, type CardEvent } from './wishCard';

// Hoja tamaño carta, en puntos.
const PAGE_W = 612;
const PAGE_H = 792;
const CARD_W = 270;
const CARD_H = 480;
const GAP = (PAGE_W - CARD_W * 2) / 3;

/** JPEG reducido: mantiene liviano el PDF aunque haya cientos de mensajes. */
async function toJpeg(png: Blob, width: number) {
  const bitmap = await createImageBitmap(png);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.round((bitmap.height * width) / bitmap.width);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { data: canvas.toDataURL('image/jpeg', 0.86), ratio: canvas.height / canvas.width };
}

/**
 * Libro de recuerdos en PDF: portada con el corazón completo y las tarjetas de todos
 * los invitados, dos por hoja.
 */
export async function renderMemoryBook(opts: {
  capacidad: number;
  messages: PublicMessage[];
  event: CardEvent;
  onProgress?: (done: number, total: number) => void;
}): Promise<Blob> {
  const { messages, event } = opts;
  // La librería solo se descarga cuando alguien pide el libro.
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'pt', format: [PAGE_W, PAGE_H], compress: true });

  const heart = await toJpeg(
    await renderHeartPng({
      capacidad: opts.capacidad,
      messages,
      nombre: event.titulo,
      brand: { titulo: event.titulo, encabezado: event.encabezado || 'Libro de recuerdos' },
      size: 1800,
    }),
    1500,
  );
  pdf.setFillColor('#12080e');
  pdf.rect(0, 0, PAGE_W, PAGE_H, 'F');
  const heartH = PAGE_W * heart.ratio;
  pdf.addImage(heart.data, 'JPEG', 0, (PAGE_H - heartH) / 2, PAGE_W, heartH);

  const theme = THEMES[event.tema];
  for (const [i, message] of messages.entries()) {
    const column = i % 2;
    if (column === 0) {
      pdf.addPage();
      pdf.setFillColor(theme.bgAlt);
      pdf.rect(0, 0, PAGE_W, PAGE_H, 'F');
    }
    const card = await toJpeg(await renderWishCard(message, event), 810);
    // Si la última hoja tiene una sola tarjeta, va al centro.
    const alone = column === 0 && i === messages.length - 1;
    const x = alone ? (PAGE_W - CARD_W) / 2 : GAP + column * (CARD_W + GAP);
    pdf.addImage(card.data, 'JPEG', x, (PAGE_H - CARD_H) / 2, CARD_W, CARD_H);
    opts.onProgress?.(i + 1, messages.length);
  }

  return pdf.output('blob');
}
