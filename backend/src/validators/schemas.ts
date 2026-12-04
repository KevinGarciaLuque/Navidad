import { z } from 'zod';
import { CAPACITY_MAX, CAPACITY_MIN, COLOR_KEYS } from '../config/constants.js';
import { cleanLine, cleanMultiline, visibleLength } from '../utils/text.js';

const line = (max: number, label: string) =>
  z
    .string({ error: `${label} es obligatorio` })
    .transform(cleanLine)
    .pipe(z.string().min(1, `${label} es obligatorio`).max(max, `${label} admite máximo ${max} caracteres`));

const color = z.enum(COLOR_KEYS as [string, ...string[]], { error: 'Selecciona un color válido' });
const codigo = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9-]{4,32}$/, 'El código debe tener de 4 a 32 letras, números o guiones');

export const idParam = z.object({ id: z.coerce.number().int().positive() });
export const codeParam = z.object({ codigo });

export const loginSchema = z.object({
  correo: z.string().trim().toLowerCase().email('Correo inválido').max(160),
  password: z.string().min(1, 'La contraseña es obligatoria').max(200),
});

export const submitSchema = z.object({
  nombre: z
    .string({ error: 'El nombre completo es obligatorio' })
    .transform(cleanLine)
    .pipe(
      z
        .string()
        .min(3, 'Escribe tu nombre completo')
        .max(100, 'El nombre admite máximo 100 caracteres'),
    ),
  mensaje: z
    .string({ error: 'El mensaje es obligatorio' })
    .transform(cleanMultiline)
    .pipe(
      z
        .string()
        .min(3, 'Escribe tu mensaje')
        .refine((s) => visibleLength(s) <= 300, 'El mensaje es demasiado largo'),
    ),
  color: color,
  identificadorEnvio: z.string().uuid('Identificador de envío inválido'),
});

const capacidad = z.coerce
  .number()
  .int('La capacidad debe ser un número entero')
  .min(CAPACITY_MIN, `La capacidad mínima es ${CAPACITY_MIN}`)
  .max(CAPACITY_MAX, `La capacidad máxima es ${CAPACITY_MAX}`);

export const createEventSchema = z.object({
  nombre: line(150, 'El nombre del evento'),
  descripcion: z.string().transform(cleanMultiline).pipe(z.string().max(2000)).nullish(),
  pregunta: line(300, 'La pregunta').optional(),
  codigo: codigo.optional(),
  capacidad,
  moderacion: z.boolean().optional(),
});

export const updateEventSchema = createEventSchema.omit({ capacidad: true }).partial();

export const capacitySchema = z.object({ capacidad });

export const soundTestSchema = z.object({
  sonido: z.enum(['campana', 'llegada', 'destello', 'latido', 'union', 'musica-final', 'detener']),
});

export const statusSchema = z.object({ action: z.enum(['open', 'close', 'pause', 'resume', 'finish']) });

export const configSchema = z
  .object({
    sonidoActivo: z.boolean(),
    volumen: z.number().int().min(0).max(100),
    musicaActiva: z.boolean(),
    duracionAnimacion: z.number().int().min(600).max(10000),
    duracionMensaje: z.number().int().min(1000).max(30000),
    duracionAnimacionFinal: z.number().int().min(10000).max(60000),
    velocidad: z.enum(['normal', 'rapida', 'auto']),
    maxCaracteres: z.number().int().min(20).max(300),
    colores: z.array(color).min(1, 'Selecciona al menos un color').max(COLOR_KEYS.length),
    temaVisual: z.string().trim().regex(/^[a-z0-9-]{1,40}$/),
  })
  .partial()
  .transform((c) => (c.colores ? { ...c, colores: [...new Set(c.colores)] } : c));

export const messageFilterSchema = z.object({
  estado: z.enum(['pendiente', 'aprobado', 'rechazado', 'eliminado']).optional(),
});
