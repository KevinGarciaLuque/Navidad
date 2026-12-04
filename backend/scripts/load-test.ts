/**
 * Prueba de carga de «Conectar desde el Corazón».
 *
 * Simula el auditorio real: pantallas y celulares conectados en tiempo real que envían
 * Post-it al mismo tiempo, reenvíos duplicados (doble toque / red inestable), un cambio
 * de capacidad en plena ráfaga, el llenado del corazón y envíos cuando ya está lleno.
 * Al final verifica la integridad de los datos y la entrega en tiempo real.
 *
 *   npm run load-test                                   → contra http://localhost:4000, 100 participantes
 *   npm run load-test -- --url=https://api.ejemplo.app --participants=100 --screens=2
 *
 * Credenciales de administrador: ADMIN_EMAIL / ADMIN_PASSWORD del .env (o --email= --password=).
 * Crea un evento temporal «CARGA-…» y lo deja finalizado al terminar.
 *
 * Importante: el envío de Post-it está limitado a 150 por minuto por IP (un auditorio sale
 * por la misma IP del Wi-Fi). Esta prueba hace ~1,25 envíos por participante desde una sola
 * máquina, por eso admite como máximo 120 participantes por ejecución.
 */
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { io, type Socket } from 'socket.io-client';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const URL_BASE = (args.url ?? 'http://localhost:4000').replace(/\/$/, '');
const API = `${URL_BASE}/api`;
const P = Number(args.participants ?? 100);
const S = Number(args.screens ?? 2);
const EMAIL = args.email ?? process.env.ADMIN_EMAIL;
const PASSWORD = args.password ?? process.env.ADMIN_PASSWORD;

if (!EMAIL || !PASSWORD) fail('Faltan credenciales: define ADMIN_EMAIL y ADMIN_PASSWORD o usa --email= --password=');
if (!(P >= 10 && P <= 120)) fail('--participants debe estar entre 10 y 120 (límite de envíos por IP).');

// Reparto de la prueba
const BURST1 = Math.round(P * 0.8); // primera ráfaga simultánea
// Segunda ráfaga, mientras se cambia la capacidad. Deja un espacio libre para que el corazón
// no se complete antes del cambio (si no, habría dos celebraciones legítimas: una por capacidad).
const BURST2 = P - BURST1 - 1;
const DUPES = Math.max(2, Math.round(P * 0.08)); // reenvíos del mismo identificador
const EXTRA = Math.max(5, Math.round(P * 0.1)); // capacidad agregada en vivo
const OVERFLOW = 5; // envíos con el corazón ya completo
const FINAL = P + EXTRA; // capacidad final = mensajes aprobados esperados

const COLORS = ['amarillo', 'rosa', 'verde', 'azul', 'lila', 'naranja', 'rojo'];
const GESTOS = [
  'Saludar con una sonrisa a cada persona que llega.',
  'Escuchar con paciencia a quien me pide ayuda.',
  'Agradecer el trabajo de mis compañeros cada día.',
  'Explicar sin tecnicismos para que todos entiendan.',
  'Llevar un café a quien tiene un turno difícil.',
];

interface Listener {
  socket: Socket;
  rol: 'pantalla' | 'participante';
  approved: Map<number, number>; // id → instante de recepción
  celebrations: number;
  joinMs: number;
}

const checks: { ok: boolean; text: string }[] = [];
const check = (ok: boolean, text: string) => checks.push({ ok, text });

function fail(msg: string): never {
  console.error(`✖ ${msg}`);
  process.exit(1);
}

async function http<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<{ status: number; data: T; ms: number }> {
  const t0 = performance.now();
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
    },
  });
  const text = await res.text();
  return { status: res.status, data: (text ? JSON.parse(text) : null) as T, ms: performance.now() - t0 };
}

function stats(values: number[]) {
  const v = [...values].sort((a, b) => a - b);
  const q = (p: number) => v[Math.min(v.length - 1, Math.floor(p * v.length))] ?? 0;
  return { n: v.length, p50: q(0.5), p95: q(0.95), max: v[v.length - 1] ?? 0 };
}
const fmt = (s: ReturnType<typeof stats>) =>
  `n=${String(s.n).padStart(3)}  p50=${s.p50.toFixed(0).padStart(5)} ms  p95=${s.p95.toFixed(0).padStart(5)} ms  máx=${s.max.toFixed(0).padStart(5)} ms`;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(cond: () => boolean, timeoutMs: number) {
  const end = Date.now() + timeoutMs;
  while (!cond() && Date.now() < end) await wait(50);
  return cond();
}

function connect(codigo: string, rol: Listener['rol']): Promise<Listener> {
  return new Promise((resolve, reject) => {
    const t0 = performance.now();
    const socket = io(URL_BASE, { transports: ['websocket'], reconnection: false, timeout: 15000 });
    const l: Listener = { socket, rol, approved: new Map(), celebrations: 0, joinMs: 0 };
    socket.on('message:approved', ({ message }: { message: { id: number } }) => {
      if (!l.approved.has(message.id)) l.approved.set(message.id, performance.now());
    });
    socket.on('celebration:start', () => l.celebrations++);
    socket.on('connect_error', reject);
    socket.on('connect', () => {
      socket.emit('event:join', { codigo, rol }, (ack: { ok: boolean }) => {
        if (!ack?.ok) return reject(new Error('join rechazado'));
        l.joinMs = performance.now() - t0;
        resolve(l);
      });
    });
  });
}

interface SubmitRes {
  duplicate?: boolean;
  estado?: string;
  message?: { id: number; posicion: number | null };
  error?: { code: string };
}

function submitter(codigo: string) {
  const sentAt = new Map<number, number>(); // id → instante del envío
  const latencies: number[] = [];
  const statuses = new Map<string, number>();
  async function send(i: number, identificadorEnvio = randomUUID()) {
    const t0 = performance.now();
    const r = await http<SubmitRes>(`/public/events/${codigo}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        nombre: `Participante ${String(i + 1).padStart(3, '0')}`,
        mensaje: GESTOS[i % GESTOS.length],
        color: COLORS[i % COLORS.length],
        identificadorEnvio,
      }),
    });
    latencies.push(r.ms);
    const key = r.status >= 400 ? `${r.status} ${r.data?.error?.code ?? ''}`.trim() : String(r.status);
    statuses.set(key, (statuses.get(key) ?? 0) + 1);
    if (r.data?.message && !r.data.duplicate) sentAt.set(r.data.message.id, t0);
    return r;
  }
  return { send, sentAt, latencies, statuses };
}

async function main() {
  console.log(`\n❤  Prueba de carga — ${URL_BASE}`);
  console.log(`   ${P} participantes · ${S} pantallas · ${DUPES} reenvíos duplicados · +${EXTRA} de capacidad en vivo\n`);

  const health = await http<{ ok: boolean }>('/health').catch(() => null);
  if (!health?.data?.ok) fail(`El backend no responde en ${API}/health`);

  const login = await http<{ token: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ correo: EMAIL, password: PASSWORD }) });
  if (login.status !== 200) fail(`No se pudo iniciar sesión como administrador (${login.status})`);
  const token = login.data.token;

  const codigo = `CARGA-${Date.now().toString(36).toUpperCase()}`;
  const created = await http<{ event: { id: number } }>('/admin/events', {
    method: 'POST',
    token,
    body: JSON.stringify({ nombre: `Prueba de carga ${new Date().toISOString()}`, codigo, capacidad: P, moderacion: false }),
  });
  if (created.status !== 201) fail(`No se pudo crear el evento de prueba (${created.status})`);
  const eventId = created.data.event.id;
  await http(`/admin/events/${eventId}/status`, { method: 'POST', token, body: JSON.stringify({ action: 'open' }) });
  console.log(`→ Evento temporal ${codigo} (id ${eventId}), capacidad ${P}`);

  const listeners: Listener[] = [];
  try {
    // 1 · Conexiones simultáneas: cada celular carga la página y se une al evento.
    const t0 = performance.now();
    const pageLoads: number[] = [];
    const conns = await Promise.all([
      ...Array.from({ length: S }, () => connect(codigo, 'pantalla')),
      ...Array.from({ length: P }, async () => {
        const r = await http(`/public/events/${codigo}`);
        pageLoads.push(r.ms);
        return connect(codigo, 'participante');
      }),
    ]);
    listeners.push(...conns);
    const joinWall = performance.now() - t0;
    console.log(`→ ${conns.length} conexiones en tiempo real abiertas en ${joinWall.toFixed(0)} ms`);

    await wait(1200); // la presencia se agrupa cada 750 ms
    const detail = await http<{ presence: { pantallas: number; participantes: number } }>(`/admin/events/${eventId}`, { token });
    check(
      detail.data.presence.pantallas === S && detail.data.presence.participantes === P,
      `Presencia: ${detail.data.presence.pantallas} pantallas y ${detail.data.presence.participantes} celulares (esperado ${S} y ${P})`,
    );

    const sub = submitter(codigo);

    // 2 · Ráfaga 1: todos envían a la vez, con reenvíos duplicados intercalados.
    const dupIds = Array.from({ length: DUPES }, () => randomUUID());
    const tBurst = performance.now();
    const burst1 = await Promise.all([
      ...Array.from({ length: BURST1 }, (_, i) => sub.send(i, i < DUPES ? dupIds[i] : undefined)),
      ...dupIds.map((id, k) => sub.send(k, id)),
    ]);
    console.log(`→ Ráfaga 1: ${burst1.length} envíos simultáneos en ${(performance.now() - tBurst).toFixed(0)} ms`);
    const dupResponses = burst1.filter((r) => r.data?.duplicate).length;
    check(dupResponses === DUPES, `Reenvíos duplicados reconocidos: ${dupResponses} de ${DUPES} (no generan notas extra)`);

    // 3 · Ráfaga 2 mientras el administrador amplía la capacidad.
    const [capRes] = await Promise.all([
      http<{ anterior: number }>(`/admin/events/${eventId}/capacity`, { method: 'PATCH', token, body: JSON.stringify({ capacidad: FINAL }) }),
      ...Array.from({ length: BURST2 }, (_, i) => sub.send(BURST1 + i)),
    ]);
    check(capRes.status === 200, `Cambio de capacidad ${P} → ${FINAL} durante la ráfaga (HTTP ${capRes.status})`);

    // 4 · Completar el corazón (dispara la celebración) y envíos con el corazón lleno.
    await Promise.all(Array.from({ length: EXTRA + 1 }, (_, i) => sub.send(P - 1 + i)));
    const overflow = await Promise.all(Array.from({ length: OVERFLOW }, (_, i) => sub.send(FINAL + i)));
    const full = overflow.filter((r) => r.status === 409 && r.data?.error?.code === 'EVENT_FULL').length;
    check(full === OVERFLOW, `Envíos con el corazón completo rechazados con aviso amable: ${full} de ${OVERFLOW}`);

    // 5 · Entrega en tiempo real a todos los conectados.
    const delivered = await until(() => listeners.every((l) => l.approved.size >= FINAL), 30000);
    await until(() => listeners.filter((l) => l.rol === 'pantalla').every((l) => l.celebrations >= 1), 10000);
    await wait(800); // margen para detectar celebraciones repetidas
    const minRecv = Math.min(...listeners.map((l) => l.approved.size));
    check(delivered, `Entrega en tiempo real: cada conexión recibió ${minRecv} de ${FINAL} notas`);
    const celebr = listeners.map((l) => l.celebrations);
    check(
      celebr.every((c) => c === 1),
      `Celebración final: exactamente 1 vez en cada conexión (recibidas: ${[...new Set(celebr)].join(', ')})`,
    );

    // 6 · Integridad en la base de datos.
    const state = await http<{
      messages: { id: number; posicion: number }[];
      stats: { aprobados: number; capacidad: number; recibidos: number };
      event: { estado: string };
    }>(`/admin/events/${eventId}/state`, { token });
    const pos = state.data.messages.map((m) => m.posicion);
    const unique = new Set(pos);
    check(state.data.stats.aprobados === FINAL, `Notas aprobadas: ${state.data.stats.aprobados} (esperado ${FINAL})`);
    check(state.data.stats.recibidos === FINAL, `Registros en la base de datos: ${state.data.stats.recibidos} (sin duplicados)`);
    check(
      unique.size === pos.length && pos.every((p) => p >= 0 && p < FINAL) && unique.size === FINAL,
      `Posiciones únicas y completas: ${unique.size} espacios distintos entre 0 y ${FINAL - 1}`,
    );
    check(state.data.event.estado === 'completado', `Estado final del evento: «${state.data.event.estado}»`);

    // Latencia de punta a punta: desde que el celular envía hasta que la pantalla lo recibe.
    const screens = listeners.filter((l) => l.rol === 'pantalla');
    const e2e: number[] = [];
    for (const [id, t] of sub.sentAt) for (const s of screens) if (s.approved.has(id)) e2e.push(s.approved.get(id)! - t);

    console.log('\n── Tiempos ───────────────────────────────────────────────');
    console.log(`  Carga de la página del celular  ${fmt(stats(pageLoads))}`);
    console.log(`  Conexión en tiempo real         ${fmt(stats(listeners.map((l) => l.joinMs)))}`);
    console.log(`  Envío de un Post-it (HTTP)      ${fmt(stats(sub.latencies))}`);
    console.log(`  Celular → pantalla (punta a punta) ${fmt(stats(e2e))}`);
    console.log('\n── Respuestas HTTP de envío ───────────────────────────────');
    for (const [k, v] of [...sub.statuses].sort()) console.log(`  ${k.padEnd(18)} ${v}`);
  } finally {
    listeners.forEach((l) => l.socket.disconnect());
    await http(`/admin/events/${eventId}/status`, { method: 'POST', token, body: JSON.stringify({ action: 'finish' }) });
  }

  console.log('\n── Verificaciones ────────────────────────────────────────');
  for (const c of checks) console.log(`  ${c.ok ? '✔' : '✖'} ${c.text}`);
  const failed = checks.filter((c) => !c.ok).length;
  console.log(failed ? `\n✖ ${failed} verificación(es) fallaron\n` : `\n✔ Todo correcto: la plataforma soporta ${P} participantes simultáneos\n`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => fail(err instanceof Error ? err.stack ?? err.message : String(err)));
