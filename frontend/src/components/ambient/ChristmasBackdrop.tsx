import { useEffect, useRef } from 'react';
import { detectTier } from '../../hooks/usePerformanceTier';

interface Props {
  /** Intensidad general (0–1.5). La pantalla del auditorio usa un poco más. */
  intensity?: number;
  className?: string;
}

interface Bokeh { x: number; y: number; r: number; vx: number; vy: number; hue: string; a: number; phase: number }
interface Flake { x: number; y: number; r: number; vy: number; sway: number; phase: number; a: number }
interface Spark { x: number; y: number; r: number; phase: number; speed: number }

const BOKEH_COLORS = ['212,175,55', '255,226,160', '141,37,53', '255,248,231', '46,110,84'];

/**
 * Fondo vivo: luces navideñas desenfocadas, nieve sutil y destellos dorados.
 * Un solo <canvas>, con densidad adaptada al equipo y pausa cuando la pestaña no está visible.
 */
export function ChristmasBackdrop({ intensity = 1, className = '' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d', { alpha: true })!;
    const tier = detectTier();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, tier === 'low' ? 1 : 1.5);
    let w = 0, h = 0, raf = 0, last = performance.now();
    let bokeh: Bokeh[] = [], flakes: Flake[] = [], sparks: Spark[] = [];
    const rand = (a: number, b: number) => a + Math.random() * (b - a);

    const seed = () => {
      const area = (w * h) / 1e6;
      const k = (tier === 'low' ? 0.45 : 1) * intensity;
      bokeh = Array.from({ length: Math.round(Math.min(22, 7 + area * 6) * k) }, () => ({
        x: rand(0, w), y: rand(0, h), r: rand(40, 150) * Math.max(0.6, Math.min(1.6, w / 1400)),
        vx: rand(-6, 6), vy: rand(-4, 4), hue: BOKEH_COLORS[Math.floor(Math.random() * BOKEH_COLORS.length)],
        a: rand(0.04, 0.13), phase: rand(0, Math.PI * 2),
      }));
      flakes = Array.from({ length: Math.round(Math.min(140, 30 + area * 45) * k) }, () => ({
        x: rand(0, w), y: rand(0, h), r: rand(0.6, 2.4), vy: rand(8, 26), sway: rand(6, 22), phase: rand(0, Math.PI * 2),
        a: rand(0.25, 0.75),
      }));
      sparks = Array.from({ length: Math.round(Math.min(60, 14 + area * 18) * k) }, () => ({
        x: rand(0, w), y: rand(0, h), r: rand(0.6, 1.8), phase: rand(0, Math.PI * 2), speed: rand(0.6, 1.8),
      }));
    };

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      if (reduce) draw(0, 0);
    };

    const draw = (dt: number, t: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (const b of bokeh) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < -b.r) b.x = w + b.r; else if (b.x > w + b.r) b.x = -b.r;
        if (b.y < -b.r) b.y = h + b.r; else if (b.y > h + b.r) b.y = -b.r;
        const pulse = 0.75 + 0.25 * Math.sin(t * 0.4 + b.phase);
        const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        g.addColorStop(0, `rgba(${b.hue},${b.a * pulse})`);
        g.addColorStop(0.55, `rgba(${b.hue},${b.a * 0.45 * pulse})`);
        g.addColorStop(1, `rgba(${b.hue},0)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      }
      for (const s of sparks) {
        const tw = Math.max(0, Math.sin(t * s.speed + s.phase));
        if (tw < 0.05) continue;
        const a = tw * 0.9;
        ctx.fillStyle = `rgba(246,227,158,${a})`;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.6 + tw * 0.6), 0, Math.PI * 2); ctx.fill();
        if (tw > 0.85) {
          ctx.strokeStyle = `rgba(255,243,196,${(tw - 0.85) * 4})`;
          ctx.lineWidth = 0.6;
          const l = s.r * 5;
          ctx.beginPath(); ctx.moveTo(s.x - l, s.y); ctx.lineTo(s.x + l, s.y); ctx.moveTo(s.x, s.y - l); ctx.lineTo(s.x, s.y + l); ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      for (const f of flakes) {
        f.y += f.vy * dt;
        if (f.y > h + 4) { f.y = -4; f.x = rand(0, w); }
        const x = f.x + Math.sin(t * 0.6 + f.phase) * f.sway;
        ctx.fillStyle = `rgba(255,248,231,${f.a})`;
        ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      draw(dt, now / 1000);
      raf = requestAnimationFrame(loop);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduce) { last = performance.now(); raf = requestAnimationFrame(loop); }
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    if (!reduce) raf = requestAnimationFrame(loop);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [intensity]);

  return (
    <div aria-hidden className={`pointer-events-none fixed inset-0 -z-10 ${className}`}>
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% 35%, #15412f 0%, #0c2b21 45%, #081f19 75%, #04120e 100%),' +
            'radial-gradient(ellipse 60% 40% at 50% 110%, rgba(141,37,53,.35), transparent 70%)',
          backgroundBlendMode: 'screen',
        }}
      />
      <canvas ref={ref} className="absolute inset-0 h-full w-full" />
      {/* Viñeta cinematográfica */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 55%, rgba(2,10,8,.75) 100%)' }} />
    </div>
  );
}
