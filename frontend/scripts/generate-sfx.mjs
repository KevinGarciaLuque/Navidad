/**
 * Genera los efectos de sonido del evento por síntesis (sin muestras de terceros):
 * todos los archivos son originales del proyecto y libres de derechos.
 *
 *   node scripts/generate-sfx.mjs   → public/audio/sfx-*.wav
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RATE = 32000;
const OUT = fileURLToPath(new URL('../public/audio/', import.meta.url));
mkdirSync(OUT, { recursive: true });

// Generador pseudoaleatorio con semilla: los sonidos salen idénticos en cada ejecución.
let seed = 20261224;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

const buffer = (seconds) => new Float32Array(Math.ceil(seconds * RATE));
const TAU = Math.PI * 2;

/** Nota senoidal con ataque y caída exponencial. */
function tone(buf, { start = 0, freq, dur, amp = 0.3, attack = 0.005, decay = 1, detune = 0, type = 'sine', glide = 0 }) {
  const s0 = Math.floor(start * RATE);
  const n = Math.min(buf.length - s0, Math.floor(dur * RATE));
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const f = freq * (1 + detune) * (1 + glide * t);
    phase += (TAU * f) / RATE;
    let w = Math.sin(phase);
    if (type === 'triangle') w = (2 / Math.PI) * Math.asin(Math.sin(phase));
    const env = Math.min(1, t / attack) * Math.exp(-t / decay);
    buf[s0 + i] += w * amp * env;
  }
}

/** Campana: parciales inarmónicos típicos de una campana pequeña. */
function bell(buf, start, freq, amp = 0.25, length = 3) {
  const partials = [
    [0.5, 0.25, 2.2], [1, 1, 1.6], [2.0, 0.45, 0.9], [2.76, 0.35, 0.6], [5.4, 0.18, 0.35], [8.93, 0.08, 0.2],
  ];
  for (const [ratio, a, d] of partials) {
    tone(buf, { start, freq: freq * ratio, dur: length, amp: amp * a, attack: 0.002, decay: d * (length / 3), detune: rnd() * 0.0015 });
  }
}

/** Ruido filtrado (paso bajo de un polo) con envolvente arbitraria. */
function noise(buf, { start = 0, dur, amp = 0.2, cutoff = (t) => 2000, env = (t) => 1 }) {
  const s0 = Math.floor(start * RATE);
  const n = Math.min(buf.length - s0, Math.floor(dur * RATE));
  let y = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const a = 1 - Math.exp((-TAU * cutoff(t / dur)) / RATE);
    y += a * (rnd() - y);
    buf[s0 + i] += y * amp * env(t / dur);
  }
}

/** Reverberación sencilla (Schroeder: combs en paralelo + pasa-todos en serie). */
function reverb(buf, { mix = 0.25, size = 1 } = {}) {
  const combs = [1557, 1617, 1491, 1422].map((d) => Math.round(d * size * (RATE / 44100)));
  const out = new Float32Array(buf.length);
  for (const d of combs) {
    const line = new Float32Array(d);
    let idx = 0, lp = 0;
    for (let i = 0; i < buf.length; i++) {
      const y = line[idx];
      lp = y * 0.8 + lp * 0.2;
      line[idx] = buf[i] + lp * 0.8;
      idx = (idx + 1) % d;
      out[i] += y / combs.length;
    }
  }
  for (const d of [225, 556].map((x) => Math.round(x * (RATE / 44100)))) {
    const line = new Float32Array(d);
    let idx = 0;
    for (let i = 0; i < out.length; i++) {
      const v = line[idx];
      const x = out[i];
      line[idx] = x + v * 0.5;
      out[i] = v - x * 0.5;
      idx = (idx + 1) % d;
    }
  }
  for (let i = 0; i < buf.length; i++) buf[i] = buf[i] * (1 - mix) + out[i] * mix * 2.2;
}

/** Normaliza, aplica fundido final y guarda WAV mono de 16 bits. */
function save(name, buf, peak = 0.85) {
  let max = 0;
  for (const v of buf) max = Math.max(max, Math.abs(v));
  const k = max ? peak / max : 1;
  const fade = Math.floor(0.08 * RATE);
  const data = Buffer.alloc(44 + buf.length * 2);
  data.write('RIFF', 0); data.writeUInt32LE(36 + buf.length * 2, 4); data.write('WAVE', 8);
  data.write('fmt ', 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34);
  data.write('data', 36); data.writeUInt32LE(buf.length * 2, 40);
  for (let i = 0; i < buf.length; i++) {
    const f = i > buf.length - fade ? (buf.length - i) / fade : 1;
    data.writeInt16LE(Math.max(-1, Math.min(1, buf[i] * k * f)) * 32767, 44 + i * 2);
  }
  writeFileSync(OUT + name, data);
  console.log(`  ✓ ${name} (${(data.length / 1024).toFixed(0)} KB)`);
}

// ── 1. Campana navideña suave (dos campanas en quinta) ──
{
  const b = buffer(3.6);
  bell(b, 0, 1046.5, 0.3, 3.2); // Do6
  bell(b, 0.18, 1568, 0.16, 2.8); // Sol6
  reverb(b, { mix: 0.3 });
  save('sfx-campana.wav', b, 0.7);
}

// ── 2. Llegada del Post-it: soplo de papel que se acerca y un toque suave al pegarse ──
{
  const b = buffer(1.4);
  noise(b, {
    dur: 0.75, amp: 0.5,
    cutoff: (p) => 600 + 4200 * p,
    env: (p) => Math.sin(Math.PI * Math.min(1, p * 1.05)) ** 2,
  });
  tone(b, { start: 0.72, freq: 180, dur: 0.25, amp: 0.45, attack: 0.002, decay: 0.05, glide: -1.5 });
  noise(b, { start: 0.72, dur: 0.12, amp: 0.25, cutoff: () => 3500, env: (p) => Math.exp(-p * 6) });
  bell(b, 0.74, 2093, 0.05, 0.6);
  reverb(b, { mix: 0.18, size: 0.7 });
  save('sfx-llegada.wav', b, 0.6);
}

// ── 3. Destello mágico: arpegio pentatónico ascendente con brillo ──
{
  const b = buffer(2.6);
  const notes = [1318.5, 1568, 1760, 2093, 2349, 2637, 3136, 3520];
  notes.forEach((f, i) => {
    tone(b, { start: i * 0.055, freq: f, dur: 1.6, amp: 0.16, attack: 0.003, decay: 0.35 });
    tone(b, { start: i * 0.055, freq: f * 2.01, dur: 0.8, amp: 0.05, attack: 0.003, decay: 0.15 });
  });
  noise(b, { dur: 1.2, amp: 0.05, cutoff: () => 9000, env: (p) => (1 - p) * Math.min(1, p * 8) });
  reverb(b, { mix: 0.35 });
  save('sfx-destello.wav', b, 0.6);
}

// ── 4. Latido del corazón (lub-dub, grave y cálido) ──
{
  const b = buffer(1.3);
  const thump = (start, f, amp) => {
    tone(b, { start, freq: f, dur: 0.35, amp, attack: 0.004, decay: 0.09, glide: -0.9 });
    tone(b, { start, freq: f * 2, dur: 0.2, amp: amp * 0.25, attack: 0.002, decay: 0.04, glide: -0.9 });
  };
  thump(0.02, 62, 0.9);
  thump(0.3, 54, 0.7);
  reverb(b, { mix: 0.12, size: 0.6 });
  save('sfx-latido.wav', b, 0.9);
}

// ── 5. Unión: acorde cálido que crece (Re mayor 9) con campanas y brillo ──
{
  const b = buffer(5.5);
  const chord = [146.8, 220, 293.7, 370, 440, 659.3];
  chord.forEach((f, i) => {
    for (const det of [-0.003, 0.003]) {
      tone(b, { start: i * 0.08, freq: f, dur: 5.2, amp: 0.07, attack: 1.8, decay: 3.5, detune: det, type: 'triangle' });
    }
  });
  bell(b, 1.6, 1174.7, 0.12, 3.5);
  bell(b, 1.9, 1760, 0.08, 3.2);
  noise(b, { dur: 4, amp: 0.03, cutoff: (p) => 3000 + 5000 * p, env: (p) => Math.sin(Math.PI * p) });
  reverb(b, { mix: 0.4, size: 1.2 });
  save('sfx-union.wav', b, 0.75);
}

console.log('Efectos generados en public/audio/');
