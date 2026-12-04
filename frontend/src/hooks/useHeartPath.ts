import { useMemo } from 'react';
import { HEART_BOUNDS, HEART_OUTLINE } from '../lib/heart';

/** Trazo SVG del corazón, con la misma silueta que el corazón colectivo. */
export function useHeartPath(size = 200) {
  return useMemo(() => {
    const k = size / Math.max(HEART_BOUNDS.width, HEART_BOUNDS.height);
    const ox = size / 2;
    const oy = size / 2 - ((HEART_BOUNDS.minY + HEART_BOUNDS.maxY) / 2) * k;
    return HEART_OUTLINE.filter((_, i) => i % 4 === 0)
      .map(([x, y], i) => `${i ? 'L' : 'M'}${(ox + x * k).toFixed(1)},${(oy + y * k).toFixed(1)}`)
      .join('') + 'Z';
  }, [size]);
}
