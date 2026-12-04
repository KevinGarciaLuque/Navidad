import { useMemo } from 'react';

interface Props {
  className?: string;
  /** Semilla para variar la forma entre ramas. */
  seed?: number;
  /** Agrega bayas rojas y esferas doradas. */
  ornaments?: boolean;
}

function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Rama de pino generada en SVG: tallo curvo con agujas en dos tonos de verde. */
export function PineBranch({ className = '', seed = 7, ornaments = true }: Props) {
  const { needles, stem, extras } = useMemo(() => {
    const r = rng(seed * 9973);
    const pts: { x: number; y: number; a: number }[] = [];
    // Curva del tallo (bezier cuadrática)
    const P0 = { x: 0, y: 0 }, P1 = { x: 180, y: 40 + r() * 30 }, P2 = { x: 400, y: 150 + r() * 40 };
    const at = (t: number) => ({
      x: (1 - t) ** 2 * P0.x + 2 * (1 - t) * t * P1.x + t * t * P2.x,
      y: (1 - t) ** 2 * P0.y + 2 * (1 - t) * t * P1.y + t * t * P2.y,
    });
    for (let i = 0; i < 70; i++) {
      const t = i / 70;
      const p = at(t);
      const q = at(Math.min(1, t + 0.01));
      pts.push({ ...p, a: Math.atan2(q.y - p.y, q.x - p.x) });
    }
    const needles: { x1: number; y1: number; x2: number; y2: number; c: string; w: number }[] = [];
    const greens = ['#0d3326', '#134634', '#1b5a43', '#0f3b2c', '#236a50'];
    pts.forEach((p, i) => {
      const len = 46 * (1 - i / 90) + r() * 12;
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const ang = p.a + side * (0.75 + r() * 0.45) + (k - 1) * 0.12;
          const l = len * (0.7 + r() * 0.35);
          needles.push({
            x1: p.x, y1: p.y, x2: p.x + Math.cos(ang) * l, y2: p.y + Math.sin(ang) * l,
            c: greens[Math.floor(r() * greens.length)], w: 1.6 + r() * 1.4,
          });
        }
      }
    });
    const stem = `M${P0.x},${P0.y} Q${P1.x},${P1.y} ${P2.x},${P2.y}`;
    const extras = [0.32, 0.55, 0.78].map((t, i) => ({ ...at(t), kind: i === 1 ? 'gold' : 'berry', off: 18 + r() * 14 }));
    return { needles, stem, extras };
  }, [seed]);

  return (
    <svg viewBox="-30 -60 470 280" className={className} aria-hidden>
      <defs>
        <radialGradient id={`bauble-${seed}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#fff3c4" />
          <stop offset="45%" stopColor="#d4af37" />
          <stop offset="100%" stopColor="#7a5c12" />
        </radialGradient>
        <radialGradient id={`berry-${seed}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#e8707e" />
          <stop offset="60%" stopColor="#8d2535" />
          <stop offset="100%" stopColor="#4a0f1a" />
        </radialGradient>
      </defs>
      <path d={stem} stroke="#3b2a1a" strokeWidth="5" fill="none" strokeLinecap="round" />
      <g strokeLinecap="round">
        {needles.map((n, i) => (
          <line key={i} x1={n.x1} y1={n.y1} x2={n.x2} y2={n.y2} stroke={n.c} strokeWidth={n.w} />
        ))}
      </g>
      {ornaments &&
        extras.map((e, i) =>
          e.kind === 'gold' ? (
            <g key={i}>
              <line x1={e.x} y1={e.y} x2={e.x} y2={e.y + e.off} stroke="#d4af37" strokeOpacity=".6" />
              <circle cx={e.x} cy={e.y + e.off + 11} r="11" fill={`url(#bauble-${seed})`} />
            </g>
          ) : (
            <g key={i}>
              <circle cx={e.x - 5} cy={e.y + 6} r="5.5" fill={`url(#berry-${seed})`} />
              <circle cx={e.x + 5} cy={e.y + 9} r="5" fill={`url(#berry-${seed})`} />
              <circle cx={e.x} cy={e.y + 14} r="4.5" fill={`url(#berry-${seed})`} />
            </g>
          ),
        )}
    </svg>
  );
}

/** Ramas en las cuatro esquinas, discretas. */
export function PineCorners({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <PineBranch seed={3} className="absolute -left-10 -top-6 w-[min(42vw,460px)] opacity-80" />
      <PineBranch seed={11} className="absolute -right-10 -top-6 w-[min(42vw,460px)] -scale-x-100 opacity-80" />
    </div>
  );
}
