import { API_URL } from './config';
import { ApiError, request } from './api';
import { adminSession } from './adminSession';
import type { EventType, Invitation } from './invitation';
import type { Product, ProductData, Reservation, ReservationState } from './rental';
import type {
  AdminEventSummary,
  AdminMessage,
  AdminUser,
  AuditEntry,
  EventConfig,
  EventDetail,
  MessageState,
  PublicState,
  SoundTest,
  StatusAction,
} from './types';

/** Llamada autenticada: si el token venció, cierra la sesión. */
async function authed<T>(path: string, init: RequestInit = {}): Promise<T> {
  const s = adminSession.get();
  if (!s) throw new ApiError(401, 'UNAUTHORIZED', 'Tu sesión terminó. Inicia sesión de nuevo.');
  try {
    return await request<T>(`/admin${path}`, { ...init, token: s.token });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) adminSession.clear();
    throw err;
  }
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

export interface EventInput {
  nombre: string;
  descripcion?: string | null;
  pregunta?: string;
  codigo?: string;
  capacidad: number;
  moderacion?: boolean;
}

export interface Client {
  id: number;
  nombre: string;
  telefono: string;
  correo: string | null;
  estado: 'activo' | 'suspendido';
  maxEventos: number;
  venceEl: string | null;
  eventos: number;
}

export interface GuestList {
  guests: { id: number; nombre: string; asistira: boolean; acompanantes: number; nota: string; fecha: string }[];
  resumen: { confirmados: number; personas: number; noAsisten: number };
}

export const adminApi = {
  catalog: () => authed<{ productos: Product[]; whatsapp: string }>('/catalog'),
  createProduct: (input: ProductData) => authed<{ id: number }>('/catalog/products', json('POST', input)),
  updateProduct: (id: number, input: ProductData) => authed<{ ok: boolean }>(`/catalog/products/${id}`, json('PUT', input)),
  deleteProduct: (id: number) => authed<{ ok: boolean }>(`/catalog/products/${id}`, json('DELETE')),
  uploadPhoto: (photo: Blob) =>
    authed<{ id: string }>('/catalog/photos', { method: 'POST', body: photo, headers: { 'Content-Type': 'image/jpeg' } }),
  saveCatalogSettings: (whatsapp: string) => authed<{ whatsapp: string }>('/catalog/settings', json('PUT', { whatsapp })),
  reservations: () => authed<{ reservations: Reservation[] }>('/reservations'),
  setReservationState: (id: number, estado: ReservationState) =>
    authed<{ reservation: Reservation }>(`/reservations/${id}`, json('PATCH', { estado })),
  deleteReservation: (id: number) => authed<{ ok: boolean }>(`/reservations/${id}`, json('DELETE')),

  clients: () => authed<{ clients: Client[] }>('/clients'),
  createClient: (input: { nombre: string; telefono: string; correo: string; password: string; maxEventos: number; venceEl: string | null }) =>
    authed<{ id: number }>('/clients', json('POST', input)),
  updateClient: (id: number, patch: Partial<{ estado: Client['estado']; maxEventos: number; venceEl: string | null; password: string }>) =>
    authed<{ ok: boolean }>(`/clients/${id}`, json('PATCH', patch)),

  createInvitation: (input: { tipo: EventType; titulo: string; fecha: string }) =>
    authed<{ eventId: number; slug: string }>('/invitations', json('POST', input)),
  invitation: (id: number) => authed<{ invitation: Invitation | null }>(`/events/${id}/invitation`),
  saveInvitation: (id: number, body: Omit<Invitation, 'eventoId'>) =>
    authed<{ invitation: Invitation }>(`/events/${id}/invitation`, json('PUT', body)),
  upload: (id: number, file: Blob, mime: string) =>
    authed<{ id: string }>(`/events/${id}/files`, { method: 'POST', body: file, headers: { 'Content-Type': mime } }),
  guests: (id: number) => authed<GuestList>(`/events/${id}/guests`),
  removeGuest: (id: number, guestId: number) => authed<{ ok: boolean }>(`/events/${id}/guests/${guestId}`, json('DELETE')),

  login: (correo: string, password: string) =>
    request<{ token: string; user: AdminUser }>('/auth/login', json('POST', { correo, password })),

  events: () => authed<{ events: AdminEventSummary[] }>('/events'),
  createEvent: (input: EventInput) => authed<EventDetail>('/events', json('POST', input)),
  detail: (id: number) => authed<EventDetail>(`/events/${id}`),
  state: (id: number) => authed<PublicState>(`/events/${id}/state`),
  updateEvent: (id: number, patch: Partial<Omit<EventInput, 'capacidad'>>) =>
    authed<EventDetail>(`/events/${id}`, json('PATCH', patch)),
  capacity: (id: number, capacidad: number) =>
    authed<{ anterior: number; reubicados: unknown[]; celebracion: boolean }>(
      `/events/${id}/capacity`,
      json('PATCH', { capacidad }),
    ),
  config: (id: number, patch: Partial<EventConfig>) => authed<EventDetail>(`/events/${id}/config`, json('PATCH', patch)),
  status: (id: number, action: StatusAction) => authed<EventDetail>(`/events/${id}/status`, json('POST', { action })),
  replay: (id: number) => authed<unknown>(`/events/${id}/celebration/replay`, json('POST')),
  resetCelebration: (id: number) => authed<unknown>(`/events/${id}/celebration/reset`, json('POST')),
  soundTest: (id: number, sonido: SoundTest) =>
    authed<{ ok: boolean; pantallas: number }>(`/events/${id}/sound-test`, json('POST', { sonido })),

  messages: (id: number, estado?: MessageState) =>
    authed<{ messages: AdminMessage[] }>(`/events/${id}/messages${estado ? `?estado=${estado}` : ''}`),
  approve: (messageId: number) => authed<{ message: AdminMessage }>(`/messages/${messageId}/approve`, json('POST')),
  reject: (messageId: number) => authed<{ message: AdminMessage }>(`/messages/${messageId}/reject`, json('POST')),
  remove: (messageId: number) => authed<{ message: AdminMessage }>(`/messages/${messageId}`, json('DELETE')),
  logs: (id: number) => authed<{ logs: AuditEntry[] }>(`/events/${id}/logs`),

  /** Descarga el CSV (con el token en la cabecera, por eso no es un enlace simple). */
  async downloadCsv(id: number) {
    const s = adminSession.get();
    const res = await fetch(`${API_URL}/api/admin/events/${id}/export.csv`, {
      headers: { Authorization: `Bearer ${s?.token ?? ''}` },
    });
    if (res.status === 401) adminSession.clear();
    if (!res.ok) throw new ApiError(res.status, 'EXPORT_FAILED', 'No se pudo exportar el CSV');
    const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? `mensajes-${id}.csv`;
    downloadBlob(await res.blob(), name);
  },
};

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
