import { useSyncExternalStore } from 'react';
import type { ProductRef } from './rental';

const KEY = 'voila-reserva';

function load(): ProductRef[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter((i) => Number.isInteger(i?.productoId) && typeof i.opcion === 'string' && i.cantidad > 0);
  } catch {
    return [];
  }
}

let items: ProductRef[] | null = null;
const listeners = new Set<() => void>();
const get = () => (items ??= load());

function set(next: ProductRef[]) {
  items = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* modo privado: el carrito vive mientras la pestaña esté abierta */
  }
  listeners.forEach((l) => l());
}

const same = (a: ProductRef, productoId: number, opcion: string) => a.productoId === productoId && a.opcion === opcion;

export const cart = {
  get,
  /** Fija la cantidad de un producto; 0 lo quita. */
  setQuantity(productoId: number, opcion: string, cantidad: number) {
    const value = Math.max(0, Math.min(5000, Math.floor(cantidad) || 0));
    const current = get();
    if (!value) return set(current.filter((i) => !same(i, productoId, opcion)));
    if (current.some((i) => same(i, productoId, opcion))) {
      return set(current.map((i) => (same(i, productoId, opcion) ? { ...i, cantidad: value } : i)));
    }
    set([...current, { productoId, opcion, cantidad: value }]);
  },
  clear: () => set([]),
};

export function useCart() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    get,
  );
}
