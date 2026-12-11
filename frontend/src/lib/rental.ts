import { API_URL } from './config';

export const CATEGORIES = {
  mobiliario: 'Mobiliario',
  audio: 'Audio',
  show: 'Show y efectos',
  combo: 'Combos',
} as const;
export type Category = keyof typeof CATEGORIES;

export const BRAND = 'Voilà';
export const BRAND_TAGLINE = 'Diseño y organización de eventos';
export const PHOTOGRAPHY_URL = 'https://kg-studio.vercel.app/';

export interface ProductOption {
  nombre: string;
  precio: number | null;
}
export interface ProductRef {
  productoId: number;
  opcion: string;
  cantidad: number;
}
export interface ProductData {
  categoria: Category;
  nombre: string;
  descripcion: string;
  incluye: string[];
  /** Lempiras; null = a cotizar. */
  precio: number | null;
  unidad: string;
  opciones: ProductOption[];
  componentes: ProductRef[];
  foto: string;
  porCantidad: boolean;
  activo: boolean;
  orden: number;
}
export interface Product extends ProductData {
  id: number;
  /** Solo en el catálogo público, para combos: lo que costaría por separado. */
  precioSeparado?: number | null;
}
export interface Catalog {
  whatsapp: string;
  productos: Product[];
}

export type ReservationState = 'nueva' | 'confirmada' | 'completada' | 'cancelada';
export interface ReservationItem extends ProductRef {
  nombre: string;
  precio: number | null;
  incluye: string[];
}
export interface Reservation {
  id: number;
  codigo: string;
  nombre: string;
  telefono: string;
  fecha: string;
  lugar: string;
  notas: string;
  items: ReservationItem[];
  total: number;
  porCotizar: boolean;
  estado: ReservationState;
  creada: string;
}

export const money = (n: number) => `L ${n.toLocaleString('en-US')}`;
export const priceLabel = (n: number | null) => (n === null ? 'A cotizar' : money(n));

export const photoUrl = (foto: string) => (foto.startsWith('/') ? foto : `${API_URL}/api/public/catalog/photos/${foto}`);

/** "2026-05-18" → "18/05/2026". */
export const shortDate = (d: string) => d.split('-').reverse().join('/');

export function unitPrice(p: Product, opcion: string): number | null {
  if (!p.opciones.length) return p.precio;
  return p.opciones.find((o) => o.nombre === opcion)?.precio ?? null;
}

export interface CartLine extends ProductRef {
  product: Product;
  precio: number | null;
}

/** Cruza el carrito guardado con el catálogo actual; descarta lo que ya no existe. */
export function cartLines(items: ProductRef[], productos: Product[]): CartLine[] {
  return items.flatMap((item) => {
    const product = productos.find((p) => p.id === item.productoId);
    if (!product) return [];
    if (product.opciones.length ? !product.opciones.some((o) => o.nombre === item.opcion) : item.opcion) return [];
    return [{ ...item, product, precio: unitPrice(product, item.opcion) }];
  });
}

export function cartTotal(lines: { precio: number | null; cantidad: number }[]) {
  return {
    total: lines.reduce((sum, l) => sum + (l.precio ?? 0) * l.cantidad, 0),
    porCotizar: lines.some((l) => l.precio === null),
  };
}

export function totalLabel({ total, porCotizar }: { total: number; porCotizar: boolean }) {
  if (!porCotizar) return money(total);
  return total ? `${money(total)} + por cotizar` : 'A cotizar';
}

/** Mensaje de WhatsApp con la reserva ya escrita. */
export function reservationWhatsapp(phone: string, r: Reservation) {
  const lines = r.items.map((i) => {
    const name = `${i.cantidad > 1 ? `${i.cantidad} × ` : ''}${i.nombre}${i.opcion ? ` (${i.opcion})` : ''}`;
    return `• ${name}: ${i.precio === null ? 'a cotizar' : money(i.precio * i.cantidad)}`;
  });
  const text = [
    `¡Hola ${BRAND}! Quiero reservar (${r.codigo}):`,
    '',
    ...lines,
    '',
    `Total estimado: ${totalLabel(r)}`,
    `Fecha: ${shortDate(r.fecha)}`,
    `Lugar: ${r.lugar}`,
    `Nombre: ${r.nombre}`,
    `Teléfono: ${r.telefono}`,
    ...(r.notas ? [`Notas: ${r.notas}`] : []),
  ].join('\n');
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}
