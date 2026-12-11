import { request } from './api';
import { API_URL, PUBLIC_URL } from './config';

export type EventType = 'boda' | 'xv' | 'cumpleanos' | 'babyshower' | 'bautizo' | 'graduacion' | 'corporativo' | 'otro';
export type Theme = 'mariposa' | 'rosa' | 'noche' | 'jardin' | 'fiesta';

export const EVENT_TYPES: Record<EventType, { nombre: string; emoji: string; ejemplo: string }> = {
  boda: { nombre: 'Boda', emoji: '💍', ejemplo: 'Ana & Luis' },
  xv: { nombre: 'XV años', emoji: '👑', ejemplo: 'Sofía' },
  cumpleanos: { nombre: 'Cumpleaños', emoji: '🎂', ejemplo: 'Carlos' },
  babyshower: { nombre: 'Baby shower', emoji: '🍼', ejemplo: 'Bebé Mateo' },
  bautizo: { nombre: 'Bautizo', emoji: '🕊️', ejemplo: 'Valentina' },
  graduacion: { nombre: 'Graduación', emoji: '🎓', ejemplo: 'Diego Ramírez' },
  corporativo: { nombre: 'Corporativo', emoji: '🏢', ejemplo: 'Aniversario de la empresa' },
  otro: { nombre: 'Otro', emoji: '✨', ejemplo: 'Nuestra celebración' },
};

/** Canción incluida para cada tipo de evento (suena cuando la invitación no tiene una propia). */
export const eventMusic = (tipo: EventType) => `/audio/musica-${tipo in EVENT_TYPES ? tipo : 'otro'}.mp3`;

export interface ThemeStyle {
  nombre: string;
  bg: string;
  bgAlt: string;
  ink: string;
  soft: string;
  accent: string;
  onAccent: string;
  card: string;
  line: string;
}

export const THEMES: Record<Theme, ThemeStyle> = {
  mariposa: { nombre: 'Mariposa marfil', bg: '#e8dac5', bgAlt: '#f4ecdf', ink: '#4a2a2e', soft: '#7d625c', accent: '#8d3a46', onAccent: '#fff8ee', card: '#fbf6ec', line: '#c9ab7a' },
  rosa: { nombre: 'Rosa y oro', bg: '#fbe9ea', bgAlt: '#fff5f4', ink: '#5b2a3c', soft: '#8f6471', accent: '#b4546e', onAccent: '#fff7f8', card: '#fffdfc', line: '#d9a86c' },
  noche: { nombre: 'Noche dorada', bg: '#0d1530', bgAlt: '#141f42', ink: '#f6efdc', soft: '#b9b6c9', accent: '#d9b552', onAccent: '#14192e', card: '#1a2750', line: '#d9b552' },
  jardin: { nombre: 'Jardín', bg: '#e9efe3', bgAlt: '#f5f8f0', ink: '#243b2c', soft: '#5d7263', accent: '#4f7a58', onAccent: '#f6faf3', card: '#fdfefb', line: '#a9bd8c' },
  fiesta: { nombre: 'Fiesta', bg: '#fff1dc', bgAlt: '#fff8ec', ink: '#3b2152', soft: '#75608a', accent: '#e0563f', onAccent: '#fff8f0', card: '#ffffff', line: '#f0a83c' },
};

export type ModuleKey =
  | 'sobre' | 'cuentaRegresiva' | 'detalles' | 'itinerario' | 'mapa' | 'video' | 'galeria'
  | 'musica' | 'playlist' | 'whatsapp' | 'regalos' | 'confirmacion' | 'muro';

export interface InvitationContent {
  tema: Theme;
  titulo: string;
  encabezado: string;
  frase: string;
  mensaje: string;
  fecha: string;
  lugar: { nombre: string; direccion: string; enlaceMapa: string };
  vestimenta: string;
  itinerario: { hora: string; titulo: string; detalle: string }[];
  videoUrl: string;
  portada: string;
  galeria: string[];
  musica: string;
  spotifyUrl: string;
  whatsapp: { numero: string; mensaje: string };
  regalos: { texto: string; cuentas: { banco: string; tipo: string; numero: string; titular: string }[] };
  confirmacion: { maxAcompanantes: number; fechaLimite: string };
  modulos: Record<ModuleKey, boolean>;
}

export interface Invitation {
  eventoId: number;
  slug: string;
  tipo: EventType;
  publicada: boolean;
  contenido: InvitationContent;
}

export interface PublicInvitation {
  slug: string;
  tipo: EventType;
  contenido: InvitationContent;
  codigo: string;
  pregunta: string;
}

export interface Rsvp {
  nombre: string;
  asistira: boolean;
  acompanantes: number;
  nota: string;
  identificadorEnvio: string;
}

export const invitationApi = {
  view: (slug: string) => request<PublicInvitation>(`/public/invitations/${encodeURIComponent(slug)}`),
  rsvp: (slug: string, body: Rsvp) =>
    request<{ ok: boolean }>(`/public/invitations/${encodeURIComponent(slug)}/rsvp`, { method: 'POST', body: JSON.stringify(body) }),
};

export const fileUrl = (id: string) => `${API_URL}/api/public/files/${id}`;
export const invitationUrl = (slug: string) => `${PUBLIC_URL}/i/${slug}`;

/** Convierte un enlace de YouTube o Vimeo en su reproductor incrustado. */
export function videoEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let id: string | null | undefined = null;
    if (host === 'youtu.be') id = u.pathname.slice(1);
    else if (host.endsWith('youtube.com')) id = u.searchParams.get('v') ?? /\/(?:shorts|embed|live)\/([^/?]+)/.exec(u.pathname)?.[1];
    else if (host.endsWith('vimeo.com')) {
      const v = /(\d{6,})/.exec(u.pathname)?.[1];
      return v ? `https://player.vimeo.com/video/${v}` : null;
    }
    return id && /^[\w-]{6,}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  } catch {
    return null;
  }
}

export function spotifyEmbed(url: string): string | null {
  const m = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]+\/)?(playlist|album|track|artist)\/([A-Za-z0-9]+)/.exec(url);
  return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}` : null;
}

export function mapQuery(c: InvitationContent): string {
  return [c.lugar.nombre, c.lugar.direccion].filter(Boolean).join(', ');
}

export function formatDate(fecha: string) {
  const d = fecha ? new Date(fecha) : null;
  if (!d || Number.isNaN(d.getTime())) return null;
  return {
    date: d,
    diaSemana: d.toLocaleDateString('es', { weekday: 'long' }),
    dia: d.getDate(),
    mes: d.toLocaleDateString('es', { month: 'long' }),
    anio: d.getFullYear(),
    hora: d.toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit', hour12: true }),
    largo: d.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  };
}

export function whatsappLink(numero: string, mensaje: string) {
  return `https://wa.me/${numero}${mensaje ? `?text=${encodeURIComponent(mensaje)}` : ''}`;
}
