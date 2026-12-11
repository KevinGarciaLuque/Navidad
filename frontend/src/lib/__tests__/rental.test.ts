import { describe, expect, it, vi } from 'vitest';
import { cartLines, cartTotal, reservationWhatsapp, totalLabel, type Product, type Reservation } from '../rental';

// La configuración lee la dirección del navegador, que aquí no existe.
vi.mock('../config', () => ({ API_URL: '' }));

const product = (over: Partial<Product>): Product => ({
  id: 1,
  categoria: 'mobiliario',
  nombre: 'Sillas',
  descripcion: '',
  incluye: [],
  precio: 15,
  unidad: 'c/u',
  opciones: [],
  componentes: [],
  foto: '',
  porCantidad: true,
  activo: true,
  orden: 1,
  ...over,
});

const catalog = [
  product({}),
  product({ id: 2, nombre: 'Pista', precio: null, opciones: [{ nombre: '5 × 5 m', precio: 5000 }] }),
  product({ id: 3, nombre: 'Manteles', precio: null }),
];

describe('carrito de rentas', () => {
  it('usa el precio de la opción elegida y descarta lo que ya no existe', () => {
    const lines = cartLines(
      [
        { productoId: 1, opcion: '', cantidad: 80 },
        { productoId: 2, opcion: '5 × 5 m', cantidad: 1 },
        { productoId: 2, opcion: 'otra', cantidad: 1 },
        { productoId: 99, opcion: '', cantidad: 1 },
      ],
      catalog,
    );
    expect(lines).toHaveLength(2);
    expect(cartTotal(lines)).toEqual({ total: 6200, porCotizar: false });
  });

  it('avisa cuando falta cotizar algo', () => {
    expect(totalLabel({ total: 6200, porCotizar: false })).toBe('L 6,200');
    expect(totalLabel({ total: 6200, porCotizar: true })).toBe('L 6,200 + por cotizar');
    expect(totalLabel({ total: 0, porCotizar: true })).toBe('A cotizar');
  });

  it('escribe la reserva completa en el mensaje de WhatsApp', () => {
    const r: Reservation = {
      id: 12,
      codigo: 'R-0012',
      nombre: 'María',
      telefono: '9999-9999',
      fecha: '2027-05-18',
      lugar: 'Salón Las Flores',
      notas: '',
      items: [{ productoId: 1, nombre: 'Sillas', opcion: '', cantidad: 80, precio: 15, incluye: [] }],
      total: 1200,
      porCotizar: false,
      estado: 'nueva',
      creada: '2026-12-11T00:00:00Z',
    };
    const url = reservationWhatsapp('50499998888', r);
    expect(url).toMatch(/^https:\/\/wa\.me\/50499998888\?text=/);
    const text = decodeURIComponent(url.split('text=')[1]);
    expect(text).toContain('• 80 × Sillas: L 1,200');
    expect(text).toContain('Fecha: 18/05/2027');
    expect(text).not.toContain('Notas');
  });
});
