export type EventState = 'borrador' | 'activo' | 'pausado' | 'cerrado' | 'completado' | 'finalizado';

export interface PublicEvent {
  id: number;
  nombre: string;
  descripcion: string | null;
  pregunta: string;
  codigo: string;
  capacidad: number;
  estado: EventState;
  moderacion: boolean;
  recepcionAbierta: boolean;
}

export interface EventConfig {
  sonidoActivo: boolean;
  volumen: number;
  musicaActiva: boolean;
  duracionAnimacion: number;
  duracionMensaje: number;
  duracionAnimacionFinal: number;
  velocidad: 'normal' | 'rapida' | 'auto';
  maxCaracteres: number;
  colores: string[];
  temaVisual: string;
}

export interface PublicMessage {
  id: number;
  nombre: string;
  mensaje: string;
  color: string;
  posicion: number | null;
  fechaAprobacion: string | null;
}

export interface EventStats {
  capacidad: number;
  recibidos: number;
  aprobados: number;
  pendientes: number;
  rechazados: number;
  eliminados: number;
  disponibles: number;
  porcentaje: number;
}

/** Presente cuando el corazón es el muro de una invitación. */
export interface WallBrand {
  slug: string;
  publicada: boolean;
  tema: string;
  titulo: string;
  encabezado: string;
  tipo?: string;
  fecha?: string;
}

export interface PublicState {
  invitacion: WallBrand | null;
  event: PublicEvent;
  config: EventConfig;
  messages: PublicMessage[];
  stats: EventStats;
  celebracion: { ejecutada: boolean; fecha: string | null };
  serverTime: string;
}

export interface SubmitResult {
  duplicate: boolean;
  estado: 'pendiente' | 'aprobado';
  message: PublicMessage;
}

// ───────────── Administración ─────────────

export type MessageState = 'pendiente' | 'aprobado' | 'rechazado' | 'eliminado';

export interface AdminMessage extends PublicMessage {
  estado: MessageState;
  fechaEnvio: string;
}

export interface AdminUser {
  id: number;
  nombre: string;
  correo: string;
  rol: string;
  /** null = dueño de la plataforma. */
  clienteId?: number | null;
}

export interface AdminEventSummary extends PublicEvent {
  slug: string | null;
  tipo: string | null;
  cliente: string | null;
  aprobados: number;
  pendientes: number;
  recibidos: number;
  createdAt: string;
  updatedAt: string;
}

export interface Presence {
  participantes: number;
  pantallas: number;
  administradores: number;
}

export interface EventDetail {
  invitacion: WallBrand | null;
  event: PublicEvent & { createdAt: string; updatedAt: string };
  config: EventConfig;
  stats: EventStats;
  celebracion: { capacidad: number | null; fecha: string | null };
  presence?: Presence;
}

export interface AuditEntry {
  id: number;
  accion: string;
  detalles: Record<string, unknown> | string | null;
  fecha: string;
  usuario: string | null;
}

export type StatusAction = 'open' | 'close' | 'pause' | 'resume' | 'finish';
export type SoundTest = 'campana' | 'llegada' | 'destello' | 'latido' | 'union' | 'musica-final' | 'detener';
