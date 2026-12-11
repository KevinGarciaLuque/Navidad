import {
  CalendarClock, CheckCircle2, Gift, Images, ListOrdered, Mail, MapPin, MessageCircle, Music, QrCode, Video,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { Backdrop } from '../components/ambient/Backdrop';
import { Logo, Ornament } from '../components/brand/Brand';
import { HeroHeart } from '../components/heart/HeroHeart';
import { SiteFooter, SiteHeader } from '../components/site/SiteLayout';
import { Reveal } from '../components/ui/Reveal';
import { APP_NAME, CONTACT_URL, TAGLINE } from '../lib/brand';
import { EVENT_TYPES } from '../lib/invitation';

const EASE = [0.22, 1, 0.36, 1] as const;

const FEATURES = [
  { icon: Mail, title: 'Sobre animado', text: 'Tus invitados lo abren con un toque y empieza la música.' },
  { icon: CalendarClock, title: 'Cuenta regresiva', text: 'Los días, horas y minutos que faltan.' },
  { icon: ListOrdered, title: 'Itinerario', text: 'Fecha, lugar, vestimenta y el programa del día.' },
  { icon: MapPin, title: 'Mapa', text: 'Llegan sin perderse con Google Maps o Waze.' },
  { icon: Images, title: 'Galería de fotos', text: 'Tus recuerdos en formato de historias.' },
  { icon: Video, title: 'Video', text: 'El video del evento dentro de la invitación.' },
  { icon: Music, title: 'Música y playlist', text: 'Tu canción de fondo y tu lista de Spotify.' },
  { icon: CheckCircle2, title: 'Confirmación', text: 'Sabes quién va y con cuántos acompañantes.' },
  { icon: QrCode, title: 'Enlace y QR', text: 'Compártela por WhatsApp o imprímela.' },
  { icon: Gift, title: 'Regalos', text: 'Datos bancarios con un botón para copiar.' },
  { icon: MessageCircle, title: 'WhatsApp', text: 'Un botón para resolver dudas al instante.' },
];

const STEPS = [
  { n: '1', title: 'Elige tu celebración', text: 'Boda, XV años, cumpleaños, baby shower y más, cada una con su estilo.' },
  { n: '2', title: 'Hazla tuya', text: 'Agrega nombres, fecha, fotos y música. Enciende solo lo que quieras mostrar.' },
  { n: '3', title: 'Compártela', text: 'Envía el enlace por WhatsApp y mira llegar las confirmaciones.' },
];

const primary =
  'inline-flex items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#f6e39e,#d4af37_45%,#b8902a)] px-8 py-4 font-semibold text-forest shadow-[0_18px_40px_-14px_rgba(212,175,55,.65)] transition hover:-translate-y-0.5 hover:brightness-110';
const secondary =
  'inline-flex items-center justify-center gap-2 rounded-full px-8 py-4 font-semibold text-ivory ring-1 ring-gold/40 transition hover:bg-ivory/10';

function Actions() {
  return (
    <div className="flex flex-wrap justify-center gap-3 lg:justify-start">
      {CONTACT_URL && (
        <a href={CONTACT_URL} target="_blank" rel="noreferrer" className={primary}>
          <MessageCircle className="h-5 w-5" /> Quiero mi invitación
        </a>
      )}
      <Link to="/admin" className={CONTACT_URL ? secondary : primary}>
        Entrar a mi cuenta
      </Link>
    </div>
  );
}

/** Vista de celular con la mariposa: muestra cómo se ve una invitación. */
function PhonePreview() {
  return (
    <motion.div
      className="relative mx-auto aspect-[9/18.5] w-[min(72vw,300px)] overflow-hidden rounded-[2.6rem] border-[7px] border-[#0b0508] bg-[#e8dac5] shadow-[0_40px_80px_-30px_rgba(0,0,0,.8),0_0_0_1px_rgba(212,175,55,.5)]"
      initial={{ opacity: 0, y: 40, rotate: 5 }}
      animate={{ opacity: 1, y: [0, -10, 0], rotate: 2 }}
      transition={{ opacity: { duration: 1.2 }, rotate: { duration: 1.4, ease: EASE }, y: { duration: 6, repeat: Infinity, ease: 'easeInOut' } }}
      aria-hidden
    >
      <video className="absolute inset-0 h-full w-full object-cover" src="/media/mariposa.mp4" poster="/media/mariposa.jpg" autoPlay loop muted playsInline />
      <div className="absolute inset-x-0 bottom-[9%] px-4 text-center text-[#4a2a2e]">
        <p className="font-display text-sm uppercase tracking-[0.12em] text-[#8d3a46] sm:text-lg">Estás cordialmente invitado</p>
        <p className="mt-3 text-[0.55rem] font-semibold uppercase tracking-[0.35em] text-[#7d625c]">Nuestra boda</p>
        <p className="mt-1 font-display text-4xl italic">Ana &amp; Luis</p>
      </div>
    </motion.div>
  );
}

export function LandingPage() {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.title = `${APP_NAME} · ${TAGLINE}`;
  }, []);

  return (
    <div className="relative">
      <Backdrop />
      <SiteHeader />
      <div className="relative">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 pt-6">
          <Logo className="text-3xl" />
          <Link to="/admin" className="rounded-full px-4 py-2 text-sm font-semibold text-ivory/80 ring-1 ring-ivory/15 hover:bg-ivory/10 hover:text-ivory">
            Ingresar
          </Link>
        </div>

        <header className="mx-auto grid min-h-[86svh] max-w-6xl items-center gap-14 px-5 py-14 lg:grid-cols-[1.15fr_1fr]">
          <motion.div className="text-center lg:text-left" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.1, ease: EASE }}>
            <p className="text-xs font-semibold uppercase tracking-[0.34em] text-gold-200/80">Invitaciones digitales</p>
            <h1 className="mt-4 font-display text-6xl leading-[0.98] sm:text-7xl lg:text-8xl">
              Invitaciones que <span className="text-gilded italic">cobran vida</span>
            </h1>
            <p className="mx-auto mt-6 max-w-lg text-lg text-ivory/75 lg:mx-0">
              Bodas, XV años, cumpleaños y cada momento que merece celebrarse. Envíala por WhatsApp y deja que tus invitados llenen un corazón con sus buenos deseos.
            </p>
            <div className="mt-9">
              <Actions />
            </div>
          </motion.div>
          <PhonePreview />
        </header>

        <section className="mx-auto max-w-5xl px-5 py-16 text-center">
          <Reveal>
            <h2 className="font-display text-5xl sm:text-6xl">Para cada celebración</h2>
            <Ornament className="my-8" />
          </Reveal>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Object.entries(EVENT_TYPES).map(([key, t], i) => (
              <Reveal key={key} delay={(i % 4) * 0.08}>
                <div className="glass rounded-3xl px-3 py-6 transition hover:-translate-y-1">
                  <span className="text-4xl">{t.emoji}</span>
                  <p className="mt-3 font-display text-2xl">{key === 'otro' ? 'Y mucho más' : t.nombre}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <Reveal className="text-center">
            <h2 className="font-display text-5xl sm:text-6xl">Todo en un solo enlace</h2>
            <Ornament className="my-8" />
          </Reveal>
          <div className="flex flex-wrap justify-center gap-4">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={(i % 4) * 0.08} className="w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(25%-0.75rem)]">
                <div className="glass h-full rounded-3xl p-6 text-center">
                  <f.icon className="mx-auto h-8 w-8 text-gold" strokeWidth={1.4} />
                  <h3 className="mt-3 font-display text-2xl">{f.title}</h3>
                  <p className="mt-1 text-sm text-ivory/65">{f.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-20 lg:grid-cols-2">
          <HeroHeart className="mx-auto aspect-[1.08] w-full max-w-[520px]" />
          <Reveal className="text-center lg:text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.34em] text-gold-200/80">Muro del corazón</p>
            <h2 className="mt-3 font-display text-5xl sm:text-6xl">Muchos deseos. Un solo corazón.</h2>
            <p className="mt-6 text-lg text-ivory/75">
              Cada invitado escribe un Post-it y juntos forman un gran corazón. Proyéctalo en la fiesta y míralos llegar en vivo, con un final que nadie se espera.
            </p>
          </Reveal>
        </section>

        <section className="mx-auto max-w-5xl px-5 py-16 text-center">
          <Reveal>
            <h2 className="font-display text-5xl sm:text-6xl">Así de fácil</h2>
            <Ornament className="my-8" />
          </Reveal>
          <div className="grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 0.12}>
                <div className="glass h-full rounded-3xl p-7">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-gold/60 font-display text-2xl text-gold-200">{s.n}</span>
                  <h3 className="mt-4 font-display text-3xl">{s.title}</h3>
                  <p className="mt-2 text-ivory/70">{s.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="px-5 py-24 text-center">
          <Reveal>
            <h2 className="mx-auto max-w-2xl font-display text-5xl sm:text-6xl">
              Tu celebración empieza con la <span className="text-gilded italic">invitación</span>
            </h2>
            <div className="mt-9 flex justify-center [&>div]:justify-center">
              <Actions />
            </div>
          </Reveal>
        </section>

        <div className="voila bg-forest text-ivory">
          <SiteFooter />
        </div>
      </div>
    </div>
  );
}
