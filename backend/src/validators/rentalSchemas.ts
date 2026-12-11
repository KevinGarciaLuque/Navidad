import { z } from 'zod';
import { cleanLine, cleanMultiline } from '../utils/text.js';

export const CATEGORIES = ['mobiliario', 'audio', 'show', 'combo'] as const;
export const RESERVATION_STATES = ['nueva', 'confirmada', 'completada', 'cancelada'] as const;

const line = (max: number) => z.string().transform(cleanLine).pipe(z.string().max(max, `Máximo ${max} caracteres`));
const required = (max: number, mensaje: string, min = 2) =>
  z.string({ error: mensaje }).transform(cleanLine).pipe(z.string().min(min, mensaje).max(max, `Máximo ${max} caracteres`));

/** Precio en lempiras; null = a cotizar. */
const price = z
  .number()
  .int('El precio debe ser un número entero')
  .min(0, 'El precio no puede ser negativo')
  .max(10_000_000, 'El precio es demasiado alto')
  .nullable();

const quantity = z.number().int().min(1, 'La cantidad mínima es 1').max(5000, 'La cantidad es demasiado grande');
const productRef = z.object({
  productoId: z.number().int().positive(),
  opcion: line(60).default(''),
  cantidad: quantity,
});

export const productSchema = z
  .object({
    categoria: z.enum(CATEGORIES),
    nombre: required(100, 'Escribe el nombre'),
    descripcion: line(300).default(''),
    incluye: z.array(required(120, 'Quita las líneas vacías', 1)).max(30, 'Máximo 30 líneas').default([]),
    precio: price.default(null),
    unidad: line(40).default(''),
    opciones: z
      .array(z.object({ nombre: required(60, 'Cada opción necesita un nombre', 1), precio: price }))
      .max(10, 'Máximo 10 opciones')
      .default([]),
    componentes: z.array(productRef).max(20, 'Máximo 20 productos por combo').default([]),
    foto: z
      .union([z.literal(''), z.string().uuid(), z.string().regex(/^\/rentas\/[a-z0-9-]+\.jpg$/)], { error: 'Foto inválida' })
      .default(''),
    porCantidad: z.boolean().default(false),
    activo: z.boolean().default(true),
    orden: z.number().int().min(0).max(9999).default(100),
  })
  .refine((p) => p.categoria !== 'combo' || p.componentes.length > 0, {
    message: 'Agrega al menos un producto al combo',
    path: ['componentes'],
  })
  .refine((p) => new Set(p.opciones.map((o) => o.nombre)).size === p.opciones.length, {
    message: 'Hay dos opciones con el mismo nombre',
    path: ['opciones'],
  });
export type ProductInput = z.infer<typeof productSchema>;

export const reservationSchema = z.object({
  nombre: required(100, 'Escribe tu nombre', 3),
  telefono: z
    .string({ error: 'Escribe tu teléfono' })
    .trim()
    .max(30)
    .refine((v) => /^[\d\s()+-]+$/.test(v) && v.replace(/\D/g, '').length >= 8, 'Escribe un teléfono válido'),
  fecha: z.string({ error: 'Elige la fecha del evento' }).regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige la fecha del evento'),
  lugar: required(200, 'Escribe el lugar del evento', 3),
  notas: z.string().transform(cleanMultiline).pipe(z.string().max(500, 'Máximo 500 caracteres')).default(''),
  items: z.array(productRef).min(1, 'Agrega al menos un producto').max(40, 'Demasiados productos'),
  identificadorEnvio: z.string().uuid('Identificador de envío inválido'),
});
export type ReservationInput = z.infer<typeof reservationSchema>;

export const reservationPatchSchema = z.object({ estado: z.enum(RESERVATION_STATES) });

export const settingsSchema = z.object({
  whatsapp: z
    .string()
    .transform((v) => v.replace(/[\s()+-]/g, ''))
    .pipe(z.string().regex(/^$|^\d{8,15}$/, 'Escribe el número con código de país, ej. 504 9999 9999')),
});

export const photoParam = z.object({ photoId: z.string().uuid('Foto inválida') });
