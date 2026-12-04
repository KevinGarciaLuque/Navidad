import { describe, expect, it } from 'vitest';
import { computeHeartLayout, insideHeart } from '../heart';

const REQUIRED = [10, 15, 17, 23, 25, 35, 47, 48, 50, 100];
const ALL = Array.from({ length: 150 }, (_, i) => i + 1);

describe('Corazón dinámico', () => {
  it.each(REQUIRED)('genera exactamente %i espacios', (n) => {
    expect(computeHeartLayout(n).slots).toHaveLength(n);
  });

  it('genera la cantidad exacta para cualquier valor de 1 a 150 (pares e impares)', () => {
    for (const n of ALL) expect(computeHeartLayout(n).slots.length, `n=${n}`).toBe(n);
  });

  it('los índices son 0..n-1 sin repetirse', () => {
    for (const n of [1, 7, 47, 100]) {
      expect(computeHeartLayout(n).slots.map((s) => s.index)).toEqual(Array.from({ length: n }, (_, i) => i));
    }
  });

  it('las notas nunca se superponen', () => {
    for (const n of ALL) {
      const { slots, cell } = computeHeartLayout(n);
      for (let i = 0; i < slots.length; i++) {
        for (let j = i + 1; j < slots.length; j++) {
          const dx = Math.abs(slots[i].x - slots[j].x);
          const dy = Math.abs(slots[i].y - slots[j].y);
          expect(dx >= cell - 1e-6 || dy >= cell - 1e-6, `n=${n} (${i},${j})`).toBe(true);
        }
      }
    }
  });

  it('la composición queda centrada y es simétrica', () => {
    for (const n of ALL) {
      const { slots, bounds } = computeHeartLayout(n);
      expect(Math.abs(bounds.minX + bounds.maxX)).toBeLessThan(1e-6);
      expect(Math.abs(bounds.minY + bounds.maxY)).toBeLessThan(1e-6);
      for (const s of slots) {
        const mirror = slots.some((o) => Math.abs(o.x + s.x) < 1e-6 && Math.abs(o.y - s.y) < 1e-6);
        expect(mirror, `n=${n} sin espejo para (${s.x.toFixed(2)}, ${s.y.toFixed(2)})`).toBe(true);
      }
    }
  });

  it('mantiene la silueta: los centros de las notas caen dentro del corazón', () => {
    for (const n of [10, 17, 25, 47, 50, 100]) {
      const { slots, origin } = computeHeartLayout(n);
      const inside = slots.filter((s) => insideHeart(s.x + origin.x, s.y + origin.y)).length;
      expect(inside / n, `n=${n}`).toBeGreaterThanOrEqual(0.9);
    }
  });

  it('al crecer la cantidad, las notas se hacen más pequeñas', () => {
    expect(computeHeartLayout(100).cell).toBeLessThan(computeHeartLayout(50).cell);
    expect(computeHeartLayout(50).cell).toBeLessThan(computeHeartLayout(10).cell);
  });

  it('el cálculo es rápido incluso para 100 participantes', () => {
    const t0 = performance.now();
    computeHeartLayout(99, { overflow: 0.31 });
    expect(performance.now() - t0).toBeLessThan(60);
  });
});
