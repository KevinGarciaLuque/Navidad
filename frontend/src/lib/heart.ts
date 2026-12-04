/**
 * Geometría dinámica del corazón de Post-it.
 *
 * Idea (igual que un corazón real de Post-it en una pizarra):
 *  1. La silueta se obtiene de la curva paramétrica clásica del corazón
 *     x = 16·sin³t,  y = 13·cos t − 5·cos 2t − 2·cos 3t − cos 4t.
 *  2. Para un tamaño de nota `s`, el corazón se corta en filas de alto `s`.
 *     En cada fila se calcula el ancho interior de la silueta (uno o dos tramos:
 *     en la parte superior los dos lóbulos) y caben ⌊ancho / s⌋ notas, centradas.
 *  3. Se busca el mayor `s` con el que caben al menos N notas.
 *  4. El excedente se retira de las filas más "apretadas" (las que más sobresalen
 *     de la silueta), por pares en las filas de dos lóbulos: el resultado tiene
 *     EXACTAMENTE N espacios, es simétrico, centrado y sin superposiciones.
 *
 * Todo se expresa en unidades propias de la curva; el componente lo escala al
 * tamaño disponible, por lo que se adapta a cualquier resolución.
 */

export interface HeartSlot {
  /** Índice de posición (coincide con `posicion` del mensaje en la base de datos). */
  index: number;
  /** Centro de la nota, en unidades del corazón (y hacia abajo). */
  x: number;
  y: number;
  /** Inclinación decorativa en grados. */
  rotation: number;
}

export interface HeartLayout {
  slots: HeartSlot[];
  /** Lado de cada celda (la nota se dibuja un poco más pequeña para dejar aire). */
  cell: number;
  /** Caja que contiene todas las notas, ya incluida media celda de margen. */
  bounds: { minX: number; maxX: number; minY: number; maxY: number; width: number; height: number };
  /** Desplazamiento aplicado para centrar (coordenadas originales = slot + origin). */
  origin: { x: number; y: number };
}

export interface HeartOptions {
  /** Cuánto puede sobresalir una fila de la silueta, en fracción de celda (0–0.6). */
  overflow?: number;
}

// ───────────── Silueta ─────────────

const SAMPLES = 720;
const OUTLINE: [number, number][] = Array.from({ length: SAMPLES }, (_, i) => {
  const t = (i / SAMPLES) * Math.PI * 2;
  const x = 16 * Math.sin(t) ** 3;
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return [x, -y]; // y hacia abajo, como en pantalla
});

const SHAPE = (() => {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of OUTLINE) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
})();

/** Contorno del corazón (para dibujar siluetas SVG con las mismas proporciones). */
export const HEART_OUTLINE = OUTLINE;
export const HEART_BOUNDS = SHAPE;

/** Tramos interiores [x0, x1] de la silueta a la altura y. */
export function rowSegments(y: number): [number, number][] {
  const xs: number[] = [];
  for (let i = 0; i < OUTLINE.length; i++) {
    const [x1, y1] = OUTLINE[i];
    const [x2, y2] = OUTLINE[(i + 1) % OUTLINE.length];
    if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
      xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
    }
  }
  xs.sort((a, b) => a - b);
  const segs: [number, number][] = [];
  for (let i = 0; i + 1 < xs.length; i += 2) segs.push([xs[i], xs[i + 1]]);
  return segs;
}

/** ¿El punto está dentro de la silueta? */
export function insideHeart(x: number, y: number): boolean {
  return rowSegments(y).some(([a, b]) => x >= a && x <= b);
}

// ───────────── Distribución ─────────────

interface Segment {
  center: number;
  width: number;
  count: number;
}
interface Row {
  y: number;
  segments: Segment[];
}

// Tabla precalculada de tramos por altura: evita recorrer el contorno en cada prueba.
const TABLE_ROWS = 3000;
const SEGMENT_TABLE: [number, number][][] = Array.from({ length: TABLE_ROWS }, (_, i) =>
  rowSegments(SHAPE.minY + ((i + 0.5) / TABLE_ROWS) * SHAPE.height),
);
function segmentsAt(y: number): [number, number][] {
  const i = Math.floor(((y - SHAPE.minY) / SHAPE.height) * TABLE_ROWS);
  return i < 0 || i >= TABLE_ROWS ? [] : SEGMENT_TABLE[i];
}

function buildRows(s: number, overflow: number, phase = 0.5, mergeGap = 0.5): { rows: Row[]; total: number } {
  const rows: Row[] = [];
  let total = 0;
  for (let k = -1; ; k++) {
    const y = SHAPE.minY + s * (k + phase);
    if (y >= SHAPE.maxY) break;
    if (y <= SHAPE.minY) continue;
    let segs = segmentsAt(y);
    // Si la hendidura entre lóbulos es estrecha, se trata como un solo tramo.
    if (segs.length === 2 && segs[1][0] - segs[0][1] < s * mergeGap) segs = [[segs[0][0], segs[1][1]]];
    const segments = segs.map(([a, b]) => {
      const width = b - a;
      const count = Math.max(0, Math.floor(width / s + overflow));
      return { center: (a + b) / 2, width, count };
    });
    // Dos lóbulos: las notas de un lado y otro no pueden tocarse.
    if (segments.length === 2) {
      const [l, r] = segments;
      while (l.count > 0 && r.count > 0 && r.center - ((r.count - 1) / 2) * s - (l.center + ((l.count - 1) / 2) * s) < s - 1e-9) {
        l.count--;
        r.count--;
      }
    }
    total += segments.reduce((acc, g) => acc + g.count, 0);
    rows.push({ y, segments });
  }
  return { rows, total };
}

// Rejilla de muestreo con sumas acumuladas 2D: el parecido de cada propuesta se mide en O(notas).
const GRID = 120;
const PAD = 0.15;
const GX0 = SHAPE.minX - SHAPE.width * PAD;
const GY0 = SHAPE.minY - SHAPE.height * PAD;
const GDX = (SHAPE.width * (1 + 2 * PAD)) / GRID;
const GDY = (SHAPE.height * (1 + 2 * PAD)) / GRID;
const PREFIX = (() => {
  const p = new Float64Array((GRID + 1) * (GRID + 1));
  for (let j = 0; j < GRID; j++) {
    const segs = rowSegments(GY0 + (j + 0.5) * GDY);
    for (let i = 0; i < GRID; i++) {
      const x = GX0 + (i + 0.5) * GDX;
      const inside = segs.some(([a, b]) => x >= a && x <= b) ? 1 : 0;
      p[(j + 1) * (GRID + 1) + i + 1] = inside + p[j * (GRID + 1) + i + 1] + p[(j + 1) * (GRID + 1) + i] - p[j * (GRID + 1) + i];
    }
  }
  return p;
})();
const HEART_HITS = PREFIX[GRID * (GRID + 1) + GRID];

/** Puntos de la rejilla dentro del rectángulo: [total, dentro del corazón]. */
function rectHits(x0: number, x1: number, y0: number, y1: number): [number, number] {
  // Índices de los puntos de la rejilla (extendida sin límite) cuyo centro cae en el rectángulo.
  const ui0 = Math.ceil((x0 - GX0) / GDX - 0.5);
  const ui1 = Math.floor((x1 - GX0) / GDX - 0.5);
  const uj0 = Math.ceil((y0 - GY0) / GDY - 0.5);
  const uj1 = Math.floor((y1 - GY0) / GDY - 0.5);
  const total = Math.max(0, ui1 - ui0 + 1) * Math.max(0, uj1 - uj0 + 1);
  // Solo los puntos dentro de la rejilla pueden estar dentro del corazón.
  const i0 = Math.max(0, ui0), i1 = Math.min(GRID - 1, ui1);
  const j0 = Math.max(0, uj0), j1 = Math.min(GRID - 1, uj1);
  if (i1 < i0 || j1 < j0) return [total, 0];
  const W = GRID + 1;
  const inside = PREFIX[(j1 + 1) * W + i1 + 1] - PREFIX[j0 * W + i1 + 1] - PREFIX[(j1 + 1) * W + i0] + PREFIX[j0 * W + i0];
  return [total, inside];
}

/**
 * Parecido entre la silueta y la unión de las notas (F-beta, 1 = idéntico).
 * β < 1 castiga más las notas que se salen del corazón que los huecos interiores.
 */
function similarity(rows: Row[], s: number): number {
  let both = 0, cells = 0;
  const h = s / 2;
  for (const row of rows) {
    for (const g of row.segments) {
      if (!g.count) continue;
      // Las notas de un tramo forman un rectángulo continuo (no se superponen entre sí).
      const half = (g.count * s) / 2;
      const [t, i] = rectHits(g.center - half, g.center + half, row.y - h, row.y + h);
      cells += t;
      both += i;
    }
  }
  if (!both) return 0;
  const precision = both / cells;
  const recall = both / HEART_HITS;
  const b2 = 0.36;
  return ((1 + b2) * precision * recall) / (b2 * precision + recall);
}

/** Qué tanto sobresalen las notas de la silueta en ese tramo (mayor = más apretado). */
const pressure = (g: Segment, s: number) => (g.count * s) / Math.max(g.width, 1e-6);

function trimExcess(rows: Row[], excess: number, s: number) {
  while (excess > 0) {
    let bestRow: Row | null = null;
    let bestCost = 0;
    let bestScore = -Infinity;
    for (const row of rows) {
      let cost = 0;
      let score = -Infinity;
      for (const g of row.segments) {
        if (g.count <= 0) continue;
        cost++; // en filas de dos lóbulos se retira una nota de cada lado
        const p = pressure(g, s);
        if (p > score) score = p;
      }
      if (!cost || cost > excess) continue;
      if (score > bestScore + 1e-9) {
        bestRow = row;
        bestCost = cost;
        bestScore = score;
      }
    }
    if (!bestRow) {
      // Último recurso (no debería ocurrir): retirar de cualquier tramo con notas.
      for (const row of rows) for (const g of row.segments) if (excess > 0 && g.count > 0) { g.count--; excess--; }
      continue;
    }
    for (const g of bestRow.segments) if (g.count > 0) g.count--;
    excess -= bestCost;
  }
}

/** Rotación determinista y suave, distinta para cada espacio. */
function rotationFor(i: number): number {
  const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return ((v - Math.floor(v)) * 2 - 1) * 4.5;
}

const cache = new Map<string, HeartLayout>();

/**
 * Calcula exactamente `n` espacios dentro de la silueta del corazón.
 * El orden de los índices va del centro hacia afuera: el corazón "crece" desde su núcleo.
 */
export function computeHeartLayout(n: number, options: HeartOptions = {}): HeartLayout {
  const count = Math.max(0, Math.floor(n));
  const overflow = Math.min(0.6, Math.max(0, options.overflow ?? 0.3));
  const key = `${count}:${overflow}`;
  const hit = cache.get(key);
  if (hit) return hit;

  if (count === 0) {
    return { slots: [], cell: SHAPE.width / 4, bounds: { ...SHAPE }, origin: { x: 0, y: 0 } };
  }

  // 1) Mayor tamaño de celda con capacidad suficiente (con cualquier desfase de filas).
  const PHASES = [0.5, 0.25, 0.75, 0];
  const capacityAt = (size: number) => Math.max(...PHASES.map((ph) => buildRows(size, overflow, ph).total));
  // Punto de partida: el lado que tendría cada nota si llenaran el área del corazón.
  const area = HEART_HITS * GDX * GDY;
  let sMax = Math.min(Math.max(SHAPE.width, SHAPE.height), Math.sqrt(area / count) * 1.6);
  while (capacityAt(sMax) < count) sMax *= 0.99;

  // 2) Se exploran tamaños algo menores, desfases y tolerancias, y se conserva la
  //    combinación cuya forma se parece más al corazón (con ligera preferencia por notas grandes).
  let best: { rows: Row[]; s: number; score: number } | null = null;
  const steps = count <= 30 ? 60 : 35;
  for (let step = 0; step <= steps; step++) {
    const size = sMax * (1 - step * 0.01);
    for (const ph of PHASES) {
      for (const ov of [overflow, overflow * 0.5, Math.min(0.6, overflow * 1.5)]) {
        for (const mg of [0.5, 0]) {
        const built = buildRows(size, ov, ph, mg);
        // Demasiado excedente = notas mucho más pequeñas de lo necesario: se descarta.
        if (built.total < count || built.total > count * 1.6 + 4) continue;
        trimExcess(built.rows, built.total - count, size);
        const score = similarity(built.rows, size) + 0.08 * (size / sMax);
        if (!best || score > best.score) best = { rows: built.rows, s: size, score };
        }
      }
    }
  }
  const { rows, s } = best!;

  const raw: { x: number; y: number }[] = [];
  for (const row of rows) {
    for (const g of row.segments) {
      for (let i = 0; i < g.count; i++) raw.push({ x: g.center + (i - (g.count - 1) / 2) * s, y: row.y });
    }
  }

  // Centrado exacto de la composición.
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of raw) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const dx = (minX + maxX) / 2;
  const dy = (minY + maxY) / 2;
  // El "corazón" visual está algo por encima del centro geométrico.
  const core = { x: 0, y: -(maxY - minY) * 0.08 };
  const ordered = raw
    .map((p) => ({ x: p.x - dx, y: p.y - dy }))
    .sort((a, b) => {
      const da = Math.hypot(a.x - core.x, (a.y - core.y) * 1.1);
      const db = Math.hypot(b.x - core.x, (b.y - core.y) * 1.1);
      return da - db || a.y - b.y || a.x - b.x;
    });

  const slots: HeartSlot[] = ordered.map((p, index) => ({ index, x: p.x, y: p.y, rotation: rotationFor(index) }));
  const w = maxX - minX + s;
  const h = maxY - minY + s;
  const layout: HeartLayout = {
    slots,
    cell: s,
    bounds: { minX: -w / 2, maxX: w / 2, minY: -h / 2, maxY: h / 2, width: w, height: h },
    origin: { x: dx, y: dy },
  };
  cache.set(key, layout);
  return layout;
}
