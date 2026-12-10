import { Music, VolumeX } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { fileUrl, mapQuery, spotifyEmbed, THEMES, videoEmbed, type PublicInvitation } from '../../lib/invitation';
import { MUSIC } from '../../lib/sound';
import { Reveal } from '../ui/Reveal';
import { Flourish } from './Decor';
import { Envelope } from './Envelope';
import { Hero } from './Hero';
import { RsvpForm } from './RsvpForm';
import { Countdown, Details, Gifts, Itinerary, MapBlock, Playlist, Section, Video, WhatsApp } from './Sections';
import { StoryGallery } from './StoryGallery';
import { WishWall } from './WishWall';

export function themeVars(tema: PublicInvitation['contenido']['tema']): CSSProperties {
  const t = THEMES[tema] ?? THEMES.mariposa;
  return {
    ['--bg' as string]: t.bg,
    ['--bg-alt' as string]: t.bgAlt,
    ['--ink' as string]: t.ink,
    ['--soft' as string]: t.soft,
    ['--accent' as string]: t.accent,
    ['--on-accent' as string]: t.onAccent,
    ['--card' as string]: t.card,
    ['--line' as string]: t.line,
  };
}

/** La invitación completa. Cada módulo aparece solo si está encendido y tiene contenido. */
export function InvitationView({ data, preview }: { data: PublicInvitation; preview?: boolean }) {
  const c = data.contenido;
  const m = c.modulos;
  const [sealed, setSealed] = useState(m.sobre);
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const music = m.musica && c.musica ? (c.musica === 'ambiente' ? MUSIC.ambiente : fileUrl(c.musica)) : null;

  const play = () => {
    // Si el navegador lo bloquea, el botón flotante queda disponible.
    void audio.current?.play().catch(() => undefined);
  };
  const toggle = () => (audio.current?.paused ? play() : audio.current?.pause());

  useEffect(() => {
    document.title = `${c.encabezado} · ${c.titulo}`;
    document.documentElement.style.background = THEMES[c.tema].bg;
    return () => {
      document.documentElement.style.background = '';
    };
  }, [c.encabezado, c.titulo, c.tema]);

  return (
    <div className="min-h-[100dvh] bg-(--bg) text-(--ink)" style={themeVars(c.tema)}>
      <AnimatePresence>
        {sealed && (
          <Envelope titulo={c.titulo} encabezado={c.encabezado} theme={c.tema} onTap={play} onOpened={() => setSealed(false)} />
        )}
      </AnimatePresence>

      <Hero c={c} started={!sealed} />

      {!sealed && (
        <main>
          {c.mensaje && (
            <Section alt>
              <Reveal>
                <p className="whitespace-pre-line font-display text-2xl italic leading-relaxed text-(--ink) sm:text-3xl">{c.mensaje}</p>
                <Flourish className="mt-8" />
              </Reveal>
            </Section>
          )}
          {m.cuentaRegresiva && c.fecha && (
            <Section title="Faltan" kicker="Cuenta regresiva">
              <Countdown fecha={c.fecha} />
            </Section>
          )}
          {m.detalles && (c.fecha || mapQuery(c) || c.vestimenta) && (
            <Section title="El gran día" kicker="Detalles" alt>
              <Details c={c} />
            </Section>
          )}
          {m.itinerario && c.itinerario.length > 0 && (
            <Section title="Itinerario" kicker="Lo que viviremos">
              <Itinerary items={c.itinerario} />
            </Section>
          )}
          {m.mapa && (mapQuery(c) || c.lugar.enlaceMapa) && (
            <Section title="Cómo llegar" kicker="Ubicación" alt>
              <MapBlock c={c} />
            </Section>
          )}
          {m.video && videoEmbed(c.videoUrl) && (
            <Section title="Nuestro video">
              <Video url={c.videoUrl} />
            </Section>
          )}
          {m.galeria && c.galeria.length > 0 && (
            <Section title="Momentos" kicker="Galería" alt>
              <StoryGallery fotos={c.galeria} />
            </Section>
          )}
          {m.playlist && spotifyEmbed(c.spotifyUrl) && (
            <Section title="Nuestra playlist" kicker="Música para celebrar">
              <Playlist url={c.spotifyUrl} />
            </Section>
          )}
          {m.confirmacion && (
            <Section title="¿Nos acompañas?" kicker="Confirma tu asistencia" alt>
              <RsvpForm slug={data.slug} config={c.confirmacion} preview={preview} />
            </Section>
          )}
          {m.muro && (
            <Section title="Muro del corazón" kicker="Déjanos tus buenos deseos">
              <WishWall codigo={data.codigo} pregunta={data.pregunta} preview={preview} />
            </Section>
          )}
          {m.regalos && (c.regalos.texto || c.regalos.cuentas.length > 0) && (
            <Section title="Regalos" alt>
              <Gifts regalos={c.regalos} />
            </Section>
          )}
          {m.whatsapp && c.whatsapp.numero && (
            <Section>
              <WhatsApp whatsapp={c.whatsapp} />
            </Section>
          )}
          <footer className="px-6 pb-24 pt-10 text-center">
            <Flourish />
            <p className="mt-5 font-display text-3xl italic text-(--accent)">{c.titulo}</p>
            <p className="mt-2 text-xs uppercase tracking-[0.3em] text-(--soft)">Te esperamos</p>
          </footer>
        </main>
      )}

      {music && (
        <>
          <audio ref={audio} src={music} loop preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
          {!sealed && (
            <button
              type="button"
              onClick={toggle}
              className="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-(--accent) text-(--on-accent) shadow-xl"
              aria-label={playing ? 'Pausar música' : 'Reproducir música'}
            >
              {playing ? <Music className="h-5 w-5 animate-pulse" /> : <VolumeX className="h-5 w-5" />}
            </button>
          )}
        </>
      )}
    </div>
  );
}
