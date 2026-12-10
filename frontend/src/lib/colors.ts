export const POSTIT_COLORS = {
  amarillo: { hex: '#FFF0A6', nombre: 'Amarillo pastel' },
  rosa: { hex: '#FFD3DF', nombre: 'Rosa pastel' },
  verde: { hex: '#CFF0D4', nombre: 'Verde pastel' },
  azul: { hex: '#CFE3FF', nombre: 'Azul pastel' },
  lila: { hex: '#E4D7FF', nombre: 'Lila pastel' },
  naranja: { hex: '#FFD9B0', nombre: 'Naranja pastel' },
  rojo: { hex: '#FFC4C4', nombre: 'Rojo pastel' },
} as const;

export type PostitColor = keyof typeof POSTIT_COLORS;
export const COLOR_KEYS = Object.keys(POSTIT_COLORS) as PostitColor[];

export function colorHex(key: string): string {
  return (POSTIT_COLORS as Record<string, { hex: string }>)[key]?.hex ?? POSTIT_COLORS.amarillo.hex;
}

export const BRAND = {
  pine: '#3a1f2e',
  wine: '#8D2535',
  gold: '#D4AF37',
  ivory: '#FFF8E7',
  forest: '#1d0f17',
} as const;
