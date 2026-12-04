/** Colores de Post-it disponibles. La clave se guarda en BD; el hex lo usa el frontend. */
export const POSTIT_COLORS = {
  amarillo: '#FFF3B0',
  rosa: '#FFD6E0',
  verde: '#D3F2D8',
  azul: '#D4E6FF',
  lila: '#E6DAFF',
  naranja: '#FFDDB8',
  rojo: '#FFC9C9',
} as const;

export type PostitColor = keyof typeof POSTIT_COLORS;
export const COLOR_KEYS = Object.keys(POSTIT_COLORS) as PostitColor[];

export const EVENT_STATES = ['borrador', 'activo', 'pausado', 'cerrado', 'completado', 'finalizado'] as const;
export type EventState = (typeof EVENT_STATES)[number];

export const MESSAGE_STATES = ['pendiente', 'aprobado', 'rechazado', 'eliminado'] as const;
export type MessageState = (typeof MESSAGE_STATES)[number];

export const CAPACITY_MIN = 1;
export const CAPACITY_MAX = 500;

export const DEFAULT_QUESTION =
  '¿Qué pequeño gesto puedo hacer desde mi puesto de trabajo para conectar desde el corazón con las personas que me rodean?';
