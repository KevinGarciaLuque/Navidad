import { useEffect, useState } from 'react';

export type PerformanceTier = 'low' | 'high';

/** Reduce efectos en equipos modestos y respeta «reducir movimiento». */
export function detectTier(): PerformanceTier {
  if (typeof window === 'undefined') return 'high';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const params = new URLSearchParams(location.search);
  if (params.get('efectos') === 'bajo') return 'low';
  if (params.get('efectos') === 'alto') return 'high';
  return reduce || cores <= 4 || memory <= 2 ? 'low' : 'high';
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}
