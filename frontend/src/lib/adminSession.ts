import { useSyncExternalStore } from 'react';
import type { AdminUser } from './types';

/** Sesión del administrador (token JWT). Se guarda en el navegador hasta que expira. */
export interface AdminSession {
  token: string;
  user: AdminUser;
  expiresAt: number;
}

const KEY = 'cc-admin-session';
const listeners = new Set<() => void>();

function decodeExp(token: string): number {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : Date.now() + 8 * 3600_000;
  } catch {
    return Date.now() + 8 * 3600_000;
  }
}

function read(): AdminSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as AdminSession;
    if (!s.token || s.expiresAt < Date.now()) {
      localStorage.removeItem(KEY);
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

let current: AdminSession | null = read();

function emit() {
  listeners.forEach((l) => l());
}

export const adminSession = {
  get: () => current,
  set(token: string, user: AdminUser) {
    current = { token, user, expiresAt: decodeExp(token) };
    localStorage.setItem(KEY, JSON.stringify(current));
    emit();
  },
  clear() {
    current = null;
    localStorage.removeItem(KEY);
    emit();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

// Si se cierra sesión en otra pestaña, también se cierra aquí.
window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    current = read();
    emit();
  }
});

export function useAdminSession() {
  return useSyncExternalStore(adminSession.subscribe, adminSession.get);
}
