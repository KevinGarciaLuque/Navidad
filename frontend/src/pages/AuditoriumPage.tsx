import { HandHeart, HeartHandshake, PauseCircle, VolumeX, Wifi, WifiOff } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { ChristmasBackdrop } from '../components/ambient/ChristmasBackdrop';
import { PineBranch } from '../components/ambient/PineBranch';
import { ArrivalOverlay, type ViewportSlot } from '../components/auditorium/ArrivalOverlay';
import { AudioGate } from '../components/auditorium/AudioGate';
import { CinematicFinale } from '../components/auditorium/CinematicFinale';
import { FullscreenButton, toggleFullscreen } from '../components/auditorium/FullscreenButton';
import { QrPanel } from '../components/auditorium/QrPanel';
import { Particles } from '../components/invitation/Decor';
import { BrandLine, HospitalLogo } from '../components/brand/Brand';
import { PostItHeart, type SlotRect } from '../components/heart/PostItHeart';
import { PostIt } from '../components/postit/PostIt';
import { useArrivalQueue } from '../hooks/useArrivalQueue';
import { useEventChannel } from '../hooks/useEventChannel';
import { CONTENT } from '../lib/content';
import { getSocket } from '../lib/socket';
import { sound } from '../lib/sound';
import type { PublicMessage } from '../lib/types';

const GATE_AUTOCLOSE_MS = 30000;

const STATUS_COPY: Record<string, { title: string; text: string } | undefined> = {
  borrador: { title: 'Muy pronto comenzamos', text: 'Prepara tu celular: en unos momentos se abrirá la recepción de mensajes.' },
  pausado: { title: 'Pausa breve', text: 'La recepción se reanudará en un momento.' },
  cerrado: { title: 'Recepción cerrada', text: 'Gracias por cada pequeño gesto compartido.' },
  finalizado: { title: 'Gracias por conectar desde el corazón', text: 'La actividad ha finalizado.' },
};

export function AuditoriumPage() {
  const { codigo: raw = '' } = useParams();
  const codigo = raw.toUpperCase();

  // ── Sonido y puerta de inicio ──
  const [gate, setGate] = useState(true);
  const [audioOn, setAudioOn] = useState(false);
  const start = useCallback((withSound: boolean) => {
    if (withSound) {
      sound.unlock();
      setAudioOn(true);
      if (!document.fullscreenElement) toggleFullscreen();
    }
    setGate(false);
  }, []);
  useEffect(() => {
    // Si la pantalla se recarga sin nadie cerca, el contenido sigue visible.
    const t = setTimeout(() => setGate(false), GATE_AUTOCLOSE_MS);
    return () => clearTimeout(t);
  }, []);

  // ── Geometría del corazón ──
  const [geometry, setGeometry] = useState<{ slots: SlotRect[]; box: DOMRect | null }>({ slots: [], box: null });
  const onGeometry = useCallback((slots: SlotRect[], box: DOMRect | null) => setGeometry({ slots, box }), []);

  // ── Celebración ──
  const [finale, setFinale] = useState<{ active: boolean; glowUpTo: number; fused: boolean; key: number }>({
    active: false,
    glowUpTo: 0,
    fused: false,
    key: 0,
  });
  const [afterglow, setAfterglow] = useState(false);
  const pendingFinale = useRef(false);
  const finaleActive = useRef(false);
  const [beat, setBeat] = useState(0);

  const launchFinale = useCallback(() => {
    if (finaleActive.current) return;
    finaleActive.current = true;
    pendingFinale.current = false;
    setAfterglow(false);
    setBeat((b) => b + 1);
    setFinale((f) => ({ active: true, glowUpTo: 0, fused: false, key: f.key + 1 }));
  }, []);
  const endFinale = useCallback(() => {
    finaleActive.current = false;
    setFinale((f) => ({ ...f, active: false, glowUpTo: 0, fused: false }));
  }, []);

  // ── Cola de llegadas ──
  const queue = useArrivalQueue({
    config: undefined,
    onSpotlight: (a) => sound.play(a.fast ? 'destello' : 'campana'),
    onLand: () => {
      sound.play('llegada');
      setBeat((b) => b + 1);
    },
    onIdle: () => {
      if (pendingFinale.current) setTimeout(launchFinale, 900);
    },
  });

  const { state, connected, error } = useEventChannel(codigo, 'pantalla', {
    onApproved: (message) => {
      if (message.posicion !== null) queue.enqueue(message);
    },
    onCelebration: ({ replay }) => {
      if (finaleActive.current) return;
      if (queue.isIdle() || replay) launchFinale();
      else pendingFinale.current = true; // espera a que aterrice el último Post-it
    },
    onCelebrationReset: () => {
      pendingFinale.current = false;
      sound.stopFinale(1200);
      endFinale();
      setAfterglow(false);
    },
  });

  // Mensajes presentes al conectarse (o reconectarse): se muestran sin animación.
  const { markSeen } = queue;
  useEffect(() => {
    if (state) markSeen(state.messages.map((m) => m.id));
  }, [state?.serverTime, markSeen]); // solo al recibir un estado completo

  // Configuración en vivo (tiempos de animación y sonido).
  const config = state?.config;
  const { setConfig } = queue;
  useEffect(() => setConfig(config), [config, setConfig]);
  // Pruebas de sonido desde el panel (solo si esta pantalla ya activó el audio).
  useEffect(() => {
    const socket = getSocket();
    const onTest = ({ sonido }: { sonido: Parameters<typeof sound.test>[0] }) => sound.test(sonido);
    socket.on('sound:test', onTest);
    return () => {
      socket.off('sound:test', onTest);
    };
  }, []);

  useEffect(() => {
    if (config && audioOn) sound.configure(config);
  }, [config, audioOn]);

  // ── Cursor y controles que se ocultan solos ──
  const [pointerActive, setPointerActive] = useState(true);
  useEffect(() => {
    let t = window.setTimeout(() => setPointerActive(false), 3000);
    const on = () => {
      setPointerActive(true);
      clearTimeout(t);
      t = window.setTimeout(() => setPointerActive(false), 3000);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') toggleFullscreen();
    };
    window.addEventListener('mousemove', on);
    window.addEventListener('keydown', key);
    return () => {
      clearTimeout(t);
      window.removeEventListener('mousemove', on);
      window.removeEventListener('keydown', key);
    };
  }, []);

  // ── Lectura de un mensaje con un clic ──
  const [reading, setReading] = useState<PublicMessage | null>(null);

  // ── Derivados ──
  const current = queue.current;
  const target: ViewportSlot | null = useMemo(() => {
    if (!current || current.message.posicion === null || !geometry.box) return null;
    const r = geometry.slots.find((s) => s.index === current.message.posicion);
    if (!r) return null;
    return { x: geometry.box.left + r.x, y: geometry.box.top + r.y, size: r.size, rotation: r.rotation };
  }, [current, geometry]);

  const visibleCount = state ? state.messages.filter((m) => !queue.pendingIds.has(m.id)).length : 0;
  const capacity = state?.event.capacidad ?? 0;
  const percent = capacity ? Math.min(100, Math.round((visibleCount / capacity) * 100)) : 0;
  const estado = state?.event.estado;
  const status = estado ? STATUS_COPY[estado] : undefined;
  const cinematic = finale.active;
  const brand = state?.invitacion ?? null;

  return (
    <div className={`relative h-[100dvh] overflow-hidden select-none ${pointerActive ? '' : 'cursor-none'}`}>
      {brand ? (
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,#4a1f2b,#1c0c12_65%,#0d0508)]">
          <Particles theme="noche" />
        </div>
      ) : (
        <>
          <ChristmasBackdrop intensity={1.2} />
          <PineBranch seed={3} className="pointer-events-none absolute -left-[3vw] -top-[2vh] w-[24vw] opacity-80" />
          <PineBranch seed={11} className="pointer-events-none absolute -right-[3vw] -top-[2vh] w-[24vw] -scale-x-100 opacity-80" />
        </>
      )}

      <div className="relative z-10 grid h-full grid-rows-[auto_1fr] px-[2.5vw] pb-[3vh] pt-[2.5vh]">
        {/* ── Encabezado ── */}
        <motion.header animate={{ opacity: cinematic ? 0 : 1 }} transition={{ duration: 1.2 }} className="grid grid-cols-[1fr_auto_1fr] items-start">
          {brand ? <span /> : <HospitalLogo className="h-[7vh] justify-self-start" />}
          <div className="text-center">
            {brand ? (
              <p className="text-[1.7vh] uppercase tracking-[0.4em] text-gold-200/80">{brand.encabezado}</p>
            ) : (
              <BrandLine className="!text-[1.35vh]" />
            )}
            <h1 className="mt-[0.6vh] font-display text-[5.4vh] leading-none">
              {brand ? (
                <span className="text-gilded italic">{brand.titulo}</span>
              ) : (
                <>Conectar desde <span className="text-gilded italic">el Corazón</span></>
              )}
            </h1>
            <p className="mt-[0.8vh] text-[1.7vh] uppercase tracking-[0.4em] text-gold-200/70">{brand ? 'Muro del corazón' : CONTENT.subtitulo}</p>
          </div>
          <div className="flex items-center gap-[1.4vh] justify-self-end pt-[1vh]">
            {!audioOn && !gate && (
              <button onClick={() => start(true)} className="flex items-center gap-[0.6vh] rounded-full px-[1.4vh] py-[0.7vh] text-[1.4vh] text-ivory/60 ring-1 ring-ivory/15 hover:text-ivory">
                <VolumeX className="h-[1.8vh] w-[1.8vh]" /> Activar sonido
              </button>
            )}
            <span className="flex items-center gap-[0.8vh] text-[1.6vh] text-ivory/65">
              {connected ? <Wifi className="h-[2vh] w-[2vh] text-emerald-300" /> : <WifiOff className="h-[2vh] w-[2vh] animate-pulse text-amber-300" />}
              {connected ? 'En vivo' : 'Reconectando…'}
            </span>
            <FullscreenButton visible={pointerActive} />
          </div>
        </motion.header>

        {/* ── Cuerpo: pregunta · corazón · QR y avance ── */}
        <div className="grid min-h-0 grid-cols-[23vw_1fr_23vw] items-center gap-[2vw]">
          <motion.aside animate={{ opacity: cinematic ? 0 : 1, x: cinematic ? '-3vw' : 0 }} transition={{ duration: 1.2 }} className="flex flex-col gap-[3vh]">
            <span className="w-fit rounded-full bg-wine/80 px-[1.6vh] py-[0.6vh] text-[1.4vh] font-semibold uppercase tracking-[0.3em] text-ivory ring-1 ring-gold/40">
              {brand ? 'Buenos deseos' : CONTENT.temporada}
            </span>
            <p className="font-display text-[3.6vh] leading-[1.18] text-ivory/95">{state?.event.pregunta ?? CONTENT.pregunta}</p>
            <span className="hairline-gold w-[60%]" />
            <ul className={`space-y-[1.6vh] text-[1.8vh] text-ivory/75 ${brand ? 'hidden' : ''}`}>
              <li className="flex items-start gap-[1.2vh]">
                <HandHeart className="mt-[0.2vh] h-[2.4vh] w-[2.4vh] shrink-0 text-wine-400" />
                <span>
                  <strong className="font-display text-[2.4vh] font-medium text-ivory">Solidaridad.</strong> {CONTENT.valores[0].resumen}
                </span>
              </li>
              <li className="flex items-start gap-[1.2vh]">
                <HeartHandshake className="mt-[0.2vh] h-[2.4vh] w-[2.4vh] shrink-0 text-gold" />
                <span>
                  <strong className="font-display text-[2.4vh] font-medium text-ivory">Humanismo.</strong> {CONTENT.valores[1].resumen}
                </span>
              </li>
            </ul>
            <p className="text-[1.7vh] italic text-gold-200/80">{brand ? 'Escanea el código y pega tu Post-it en el corazón.' : CONTENT.lema}</p>
          </motion.aside>

          <main className="relative h-full min-h-0">
            {error && !state && <p className="mt-[20vh] text-center text-[3vh]">{error}</p>}
            {state && (
              <PostItHeart
                capacity={capacity}
                messages={state.messages}
                hiddenIds={queue.pendingIds}
                onGeometry={onGeometry}
                beat={beat}
                glowUpTo={finale.glowUpTo}
                fused={finale.fused}
                onSelect={!current && !cinematic ? setReading : undefined}
              />
            )}
          </main>

          <motion.aside animate={{ opacity: cinematic ? 0 : 1, x: cinematic ? '3vw' : 0 }} transition={{ duration: 1.2 }} className="flex flex-col items-center gap-[4vh]">
            <QrPanel codigo={codigo} caption={brand ? 'Escanea y deja tus buenos deseos' : undefined} />
            {state && (
              <div className="w-full text-center">
                <p className="font-display text-[3.4vh] leading-tight">
                  <motion.span key={visibleCount} initial={{ scale: 1.5, color: '#fff3c4' }} animate={{ scale: 1, color: '#f1dc9a' }} transition={{ duration: 0.8 }} className="inline-block font-semibold">
                    {visibleCount}
                  </motion.span>{' '}
                  de {capacity}
                  <br />
                  <span className="text-[2.4vh] text-ivory/75">corazones conectados</span>
                </p>
                <div className="mt-[1.6vh] h-[1vh] overflow-hidden rounded-full bg-ivory/10 ring-1 ring-ivory/10">
                  <motion.div
                    className="h-full rounded-full bg-[linear-gradient(90deg,#8d2535,#d4af37,#f6e39e)] shadow-[0_0_1.5vh_rgba(212,175,55,.6)]"
                    animate={{ width: `${percent}%` }}
                    transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
                <p className="mt-[1vh] text-[1.5vh] text-ivory/50">{percent}% del corazón</p>
              </div>
            )}
          </motion.aside>
        </div>
      </div>

      {/* Avisos de estado */}
      <AnimatePresence>
        {status && !cinematic && (
          <motion.div
            key={estado}
            className="glass fixed bottom-[4vh] left-1/2 z-20 flex -translate-x-1/2 items-center gap-[1.6vh] rounded-full px-[3vh] py-[1.6vh]"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
          >
            <PauseCircle className="h-[2.8vh] w-[2.8vh] text-gold" />
            <div>
              <p className="font-display text-[2.6vh] leading-none">{status.title}</p>
              <p className="mt-[0.4vh] text-[1.6vh] text-ivory/65">{status.text}</p>
            </div>
          </motion.div>
        )}
        {afterglow && !cinematic && (
          <motion.p
            key="afterglow"
            className="pointer-events-none fixed bottom-[1.2vh] left-1/2 z-20 -translate-x-1/2 whitespace-nowrap font-display text-[2.8vh] italic text-gold-200 [text-shadow:0_2px_12px_rgba(0,0,0,.8)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2 }}
          >
            {brand ? 'Muchos deseos. Un solo corazón.' : 'Muchos gestos. Un solo corazón.'}
          </motion.p>
        )}
      </AnimatePresence>

      <ArrivalOverlay arrival={current} target={target} />

      {finale.active && (
        <CinematicFinale
          key={finale.key}
          brand={brand}
          duration={config?.duracionAnimacionFinal ?? 22000}
          heartBox={geometry.box}
          slots={geometry.slots}
          onGlow={(n) => setFinale((f) => ({ ...f, glowUpTo: n }))}
          onFuse={(fused) => setFinale((f) => ({ ...f, fused }))}
          onFinished={() => {
            endFinale();
            setAfterglow(true);
          }}
        />
      )}

      {/* Lectura de un mensaje */}
      <AnimatePresence>
        {reading && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-forest-900/80 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setReading(null)}
          >
            <motion.div initial={{ scale: 0.6, rotate: -6 }} animate={{ scale: 1, rotate: -2 }} exit={{ scale: 0.6, opacity: 0 }} className="w-[min(56vh,40vw)]">
              <PostIt color={reading.color} mensaje={reading.mensaje} nombre={reading.nombre} className="w-full" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{gate && <AudioGate key="gate" onStart={start} titulo={brand?.titulo} />}</AnimatePresence>
    </div>
  );
}
