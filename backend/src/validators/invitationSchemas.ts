import { z } from 'zod';
import { EVENT_TYPES, THEMES } from '../config/eventTypes.js';
import { cleanLine, cleanMultiline } from '../utils/text.js';

/** Texto de una línea, opcional (vacío permitido). */
const short = (max: number) => z.string().transform(cleanLine).pipe(z.string().max(max, `Máximo ${max} caracteres`)).default('');
const long = (max: number) => z.string().transform(cleanMultiline).pipe(z.string().max(max, `Máximo ${max} caracteres`)).default('');

/** Enlace https hacia uno de los dominios permitidos (o vacío). */
const link = (hosts: RegExp | null, mensaje: string) =>
  z
    .string()
    .trim()
    .max(500, 'El enlace es demasiado largo')
    .refine((v) => {
      if (!v) return true;
      try {
        const u = new URL(v);
        return u.protocol === 'https:' && (!hosts || hosts.test(u.hostname));
      } catch {
        return false;
      }
    }, mensaje)
    .default('');

const fileId = z.string().uuid('Archivo inválido');
const optionalFile = z.union([z.literal(''), fileId]).default('');

export const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$/, 'El enlace debe tener de 3 a 60 letras minúsculas, números o guiones');

const localDateTime = z
  .string()
  .regex(/^$|^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Fecha y hora inválidas')
  .default('');
const localDate = z
  .string()
  .regex(/^$|^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida')
  .default('');

export const MODULES = [
  'sobre',
  'cuentaRegresiva',
  'detalles',
  'itinerario',
  'mapa',
  'video',
  'galeria',
  'musica',
  'playlist',
  'whatsapp',
  'regalos',
  'confirmacion',
  'muro',
] as const;

const flag = z.boolean().default(false);
const modulos = z.object(Object.fromEntries(MODULES.map((m) => [m, flag])) as Record<(typeof MODULES)[number], typeof flag>);

export const invitationContent = z.object({
  tema: z.enum(THEMES),
  titulo: z
    .string()
    .transform(cleanLine)
    .pipe(z.string().min(1, 'Escribe el nombre de los festejados').max(80, 'Máximo 80 caracteres')),
  encabezado: short(60),
  frase: short(80),
  mensaje: long(600),
  fecha: localDateTime,
  lugar: z
    .object({
      nombre: short(120),
      direccion: short(250),
      enlaceMapa: link(/(^|\.)(google\.[a-z.]+|goo\.gl|waze\.com|apple\.com)$/i, 'Pega un enlace de Google Maps, Waze o Apple Maps'),
    })
    .prefault({}),
  vestimenta: short(120),
  itinerario: z
    .array(z.object({ hora: short(20), titulo: short(80), detalle: short(160) }))
    .max(20, 'Máximo 20 actividades')
    .default([]),
  videoUrl: link(/(^|\.)(youtube\.com|youtu\.be|vimeo\.com)$/i, 'Pega un enlace de YouTube o Vimeo'),
  portada: optionalFile,
  galeria: z.array(fileId).max(20, 'Máximo 20 fotos').default([]),
  /** '' = sin música, 'ambiente' = melodía incluida, o el id de un MP3 subido. */
  musica: z.union([z.literal(''), z.literal('ambiente'), fileId]).default('ambiente'),
  spotifyUrl: link(/^open\.spotify\.com$/i, 'Pega un enlace de open.spotify.com'),
  whatsapp: z
    .object({
      numero: z
        .string()
        .transform((v) => v.replace(/[\s()+-]/g, ''))
        .pipe(z.string().regex(/^$|^\d{8,15}$/, 'Escribe el número con código de país, ej. 504 9999 9999'))
        .default(''),
      mensaje: short(200),
    })
    .prefault({}),
  regalos: z
    .object({
      texto: long(300),
      cuentas: z
        .array(z.object({ banco: short(60), tipo: short(40), numero: short(40), titular: short(100) }))
        .max(5, 'Máximo 5 cuentas')
        .default([]),
    })
    .prefault({}),
  confirmacion: z
    .object({
      maxAcompanantes: z.number().int().min(0).max(20).default(2),
      fechaLimite: localDate,
    })
    .prefault({}),
  modulos,
});
export type InvitationContent = z.infer<typeof invitationContent>;

export const createInvitationSchema = z.object({
  tipo: z.enum(EVENT_TYPES),
  titulo: z
    .string()
    .transform(cleanLine)
    .pipe(z.string().min(1, 'Escribe el nombre de los festejados').max(80, 'Máximo 80 caracteres')),
  fecha: localDateTime,
  slug: slug.optional(),
});

export const saveInvitationSchema = z.object({
  tipo: z.enum(EVENT_TYPES),
  slug,
  publicada: z.boolean(),
  contenido: invitationContent,
});

export const slugParam = z.object({ slug });
export const fileParam = z.object({ fileId });
export const guestParam = z.object({ id: z.coerce.number().int().positive(), guestId: z.coerce.number().int().positive() });

export const rsvpSchema = z.object({
  nombre: z
    .string({ error: 'Escribe tu nombre' })
    .transform(cleanLine)
    .pipe(z.string().min(3, 'Escribe tu nombre completo').max(100, 'Máximo 100 caracteres')),
  asistira: z.boolean({ error: 'Indica si asistirás' }),
  acompanantes: z.number().int().min(0).max(20).default(0),
  nota: long(300),
  identificadorEnvio: z.string().uuid('Identificador de envío inválido'),
});

const clientBase = {
  nombre: z.string().transform(cleanLine).pipe(z.string().min(2, 'Escribe el nombre del cliente').max(120)),
  telefono: short(30),
  maxEventos: z.number().int().min(1, 'Mínimo 1 evento').max(500),
  venceEl: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida'), z.null()]),
};
const password = z.string().trim().min(10, 'La contraseña debe tener al menos 10 caracteres').max(200);

export const createClientSchema = z.object({
  ...clientBase,
  venceEl: clientBase.venceEl.default(null),
  correo: z.string().trim().toLowerCase().email('Correo inválido').max(160),
  password,
});

export const updateClientSchema = z
  .object({
    nombre: clientBase.nombre,
    telefono: z.string().transform(cleanLine).pipe(z.string().max(30)),
    maxEventos: clientBase.maxEventos,
    venceEl: clientBase.venceEl,
    estado: z.enum(['activo', 'suspendido']),
    password,
  })
  .partial();
