import { ArrowDown, ArrowRight, Cross, Gift, HandHeart, HeartHandshake, House, ShieldAlert, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { ChristmasBackdrop } from '../components/ambient/ChristmasBackdrop';
import { PineBranch, PineCorners } from '../components/ambient/PineBranch';
import { BrandLine, HospitalLogo, Ornament } from '../components/brand/Brand';
import { HeroHeart } from '../components/heart/HeroHeart';
import { Button } from '../components/ui/Button';
import { Reveal } from '../components/ui/Reveal';
import { publicApi } from '../lib/api';
import { CONTENT } from '../lib/content';
import type { PublicEvent } from '../lib/types';

const ease = [0.22, 1, 0.36, 1] as const;

function useCurrentEvent() {
  const [event, setEvent] = useState<PublicEvent | null | undefined>(undefined);
  useEffect(() => {
    publicApi
      .current()
      .then((r) => setEvent(r.event))
      .catch(() => setEvent(null));
  }, []);
  return event;
}

function ParticipateCta({ event, size = 'lg' }: { event: PublicEvent | null | undefined; size?: 'lg' | 'md' }) {
  const navigate = useNavigate();
  const [codigo, setCodigo] = useState('');
  const [asking, setAsking] = useState(false);

  const go = () => {
    if (event) navigate(`/participar/${event.codigo}`);
    else setAsking(true);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const c = codigo.trim().toUpperCase();
    if (/^[A-Z0-9-]{4,32}$/.test(c)) navigate(`/participar/${c}`);
  };

  if (asking) {
    return (
      <form onSubmit={submit} className="flex w-full max-w-sm items-center gap-2 rounded-full bg-ivory/5 p-1.5 ring-1 ring-gold/30">
        <label htmlFor="codigo-evento" className="sr-only">
          Código del evento
        </label>
        <input
          id="codigo-evento"
          autoFocus
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          placeholder="Código del evento"
          className="min-w-0 flex-1 bg-transparent px-4 py-2 uppercase tracking-widest text-ivory placeholder:normal-case placeholder:tracking-normal placeholder:text-ivory/40 focus:outline-none"
        />
        <Button type="submit" className="!px-5 !py-2.5">
          Entrar <ArrowRight className="h-4 w-4" />
        </Button>
      </form>
    );
  }
  return (
    <Button onClick={go} className={size === 'lg' ? 'px-9 py-4 text-lg' : ''} disabled={event === undefined}>
      <HandHeart className="h-5 w-5" /> Participar
    </Button>
  );
}

export function LandingPage() {
  const event = useCurrentEvent();

  return (
    <div className="relative">
      <ChristmasBackdrop />

      {/* ───────────── Hero ───────────── */}
      <header className="relative flex min-h-[100dvh] flex-col overflow-hidden">
        <PineCorners className="opacity-90" />
        <nav className="relative z-10 flex items-center justify-between px-5 pt-5 sm:px-10 sm:pt-7">
          <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, ease }}>
            <HospitalLogo className="h-12 sm:h-14" />
          </motion.div>
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4, duration: 1 }}
            className="rounded-full bg-wine/80 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.25em] text-ivory ring-1 ring-gold/40"
          >
            {CONTENT.temporada}
          </motion.span>
        </nav>

        <div className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 items-center gap-6 px-5 pb-16 pt-2 sm:px-10 lg:grid-cols-[1.05fr_1fr] lg:gap-4">
          <div className="order-2 text-center lg:order-1 lg:text-left">
            <motion.p
              initial={{ opacity: 0, letterSpacing: '0.6em' }}
              animate={{ opacity: 1, letterSpacing: '0.32em' }}
              transition={{ duration: 1.6, ease }}
              className="mb-5 text-xs font-semibold uppercase text-gold-200/90 sm:text-sm"
            >
              {CONTENT.departamento} · {CONTENT.encuentro}
            </motion.p>
            <h1 className="font-display text-[clamp(3rem,8.5vw,7.2rem)] font-medium leading-[0.92] tracking-tight">
              <motion.span
                className="block"
                initial={{ opacity: 0, y: 40, filter: 'blur(10px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 1.4, delay: 0.3, ease }}
              >
                Conectar desde
              </motion.span>
              <motion.span
                className="text-gilded block italic"
                initial={{ opacity: 0, y: 40, filter: 'blur(10px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 1.4, delay: 0.6, ease }}
              >
                el Corazón
              </motion.span>
            </h1>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2, duration: 1.2 }}>
              <p className="mt-6 font-display text-2xl text-ivory/90 sm:text-3xl">
                <span className="text-gold-200">Solidaridad</span> <span className="text-gold/60">y</span>{' '}
                <span className="text-gold-200">Humanismo</span>
              </p>
              <p className="mx-auto mt-4 max-w-md text-lg italic text-ivory/70 lg:mx-0">{CONTENT.lema}</p>
              <div className="mt-9 flex flex-col items-center gap-4 sm:flex-row sm:justify-center lg:justify-start">
                <ParticipateCta event={event} />
                <a href="#valores" className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-ivory/75 hover:text-ivory">
                  Conocer los valores <ArrowDown className="h-4 w-4" />
                </a>
              </div>
            </motion.div>
          </div>
          <HeroHeart className="order-1 mx-auto aspect-[1.08] w-full max-w-[min(64vw,40vh,620px)] sm:max-w-[min(70vw,520px)] lg:order-2 lg:max-w-[620px]" />
        </div>

        <motion.div
          className="absolute bottom-6 left-1/2 z-10 -translate-x-1/2 text-gold-200/60"
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 2.4, repeat: Infinity }}
          aria-hidden
        >
          <ArrowDown className="h-5 w-5" />
        </motion.div>
      </header>

      <main className="relative z-10">
        {/* ───────────── Significado ───────────── */}
        <section className="mx-auto max-w-4xl px-6 py-28 text-center sm:py-36">
          <Reveal>
            <BrandLine />
            <Ornament className="my-8" />
            <p className="font-display text-[clamp(1.7rem,3.6vw,2.7rem)] leading-snug text-ivory/95">
              Conectar desde el corazón significa <em className="text-gold-200">mirar más allá</em> de nuestras propias obligaciones,
              reconocer las necesidades de quienes nos rodean y comprender que{' '}
              <em className="text-gold-200">un pequeño gesto puede hacer una gran diferencia.</em>
            </p>
          </Reveal>
        </section>

        {/* ───────────── Valores ───────────── */}
        <section id="valores" className="mx-auto max-w-6xl scroll-mt-10 px-5 pb-28 sm:px-8">
          <Reveal className="mb-14 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.32em] text-gold-200/80">Nuestros valores</p>
            <h2 className="mt-3 font-display text-5xl sm:text-6xl">{CONTENT.subtitulo}</h2>
          </Reveal>
          <div className="grid gap-6 md:grid-cols-2">
            {CONTENT.valores.map((v, idx) => {
              const Icon = idx === 0 ? HandHeart : HeartHandshake;
              return (
                <Reveal key={v.id} delay={idx * 0.15}>
                  <article className="glass relative h-full overflow-hidden rounded-[28px] p-8 sm:p-10">
                    <div
                      className={`absolute -right-16 -top-16 h-56 w-56 rounded-full blur-3xl ${idx === 0 ? 'bg-wine/40' : 'bg-gold/20'}`}
                      aria-hidden
                    />
                    <div className="relative">
                      <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-gold/30 to-gold/5 ring-1 ring-gold/40">
                        <Icon className="h-7 w-7 text-gold-200" />
                      </span>
                      <h3 className="mt-6 font-display text-5xl text-ivory">{v.nombre}</h3>
                      <p className="mt-2 text-lg italic text-gold-200/90">{v.resumen}</p>
                      <ol className="mt-8 space-y-5">
                        {v.puntos.map((p, i) => (
                          <li key={p} className="flex gap-5">
                            <span className="font-display text-3xl leading-none text-gold/80">{String(i + 1).padStart(2, '0')}</span>
                            <span className="pt-1 text-[1.05rem] leading-relaxed text-ivory/85">{p}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* ───────────── Reflexión: dos mitades ───────────── */}
        <section className="relative overflow-hidden px-5 py-28 sm:py-36">
          <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-[1fr_auto_1fr]">
            <Reveal className="text-center md:text-right">
              <p className="text-xs font-semibold uppercase tracking-[0.32em] text-wine-400">Solidaridad</p>
              <p className="mt-4 font-display text-3xl leading-snug sm:text-4xl">{CONTENT.reflexion.solidaridad}</p>
            </Reveal>
            <Reveal delay={0.2} className="flex justify-center">
              <motion.svg
                viewBox="0 0 24 22"
                className="h-24 w-24 drop-shadow-[0_0_30px_rgba(212,175,55,.55)]"
                animate={{ scale: [1, 1.08, 1, 1.05, 1] }}
                transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 0.6 }}
                aria-hidden
              >
                <defs>
                  <linearGradient id="refl" x1="0" x2="1">
                    <stop offset="0.5" stopColor="#b4404f" />
                    <stop offset="0.5" stopColor="#d4af37" />
                  </linearGradient>
                </defs>
                <path
                  fill="url(#refl)"
                  d="M12 21.4 10.6 20C5.4 15.4 2 12.3 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.4 22 8.5c0 3.8-3.4 6.9-8.6 11.5L12 21.4z"
                />
              </motion.svg>
            </Reveal>
            <Reveal delay={0.35} className="text-center md:text-left">
              <p className="text-xs font-semibold uppercase tracking-[0.32em] text-gold">Humanismo</p>
              <p className="mt-4 font-display text-3xl leading-snug sm:text-4xl">{CONTENT.reflexion.humanismo}</p>
            </Reveal>
          </div>
        </section>

        {/* ───────────── La pregunta ───────────── */}
        <section className="px-5 pb-28">
          <Reveal>
            <div className="glass relative mx-auto max-w-5xl overflow-hidden rounded-[36px] px-6 py-16 text-center sm:px-16 sm:py-20">
              <PineBranch seed={5} className="pointer-events-none absolute -left-24 -top-16 w-80 opacity-50" />
              <PineBranch seed={13} className="pointer-events-none absolute -bottom-20 -right-24 w-80 rotate-180 opacity-50" />
              <p className="relative text-xs font-semibold uppercase tracking-[0.32em] text-gold-200/80">La actividad</p>
              <h2 className="relative mx-auto mt-6 max-w-3xl font-display text-[clamp(2rem,4.4vw,3.4rem)] leading-tight">
                {CONTENT.pregunta}
              </h2>
              <p className="relative mx-auto mt-6 max-w-xl text-lg text-ivory/75">{CONTENT.invitacion}</p>
              <div className="relative mt-10 flex justify-center">
                <ParticipateCta event={event} />
              </div>
              <p className="relative mx-auto mt-8 flex max-w-md items-start justify-center gap-2 text-sm text-ivory/55">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-gold/70" /> {CONTENT.avisoPacientes}
              </p>
            </div>
          </Reveal>
        </section>

        {/* ───────────── Cada mensaje es una oportunidad ───────────── */}
        <section className="mx-auto max-w-4xl px-6 py-24 text-center">
          <Reveal>
            <h2 className="font-display text-5xl sm:text-6xl">{CONTENT.oportunidad.titulo}</h2>
            <Ornament className="my-8" />
            <blockquote className="space-y-5 font-display text-2xl italic leading-relaxed text-ivory/85 sm:text-3xl">
              <p>«{CONTENT.oportunidad.texto[0]}</p>
              <p>
                {CONTENT.oportunidad.texto[1].replace('escuchado, comprendido y acompañado.', '')}
                <span className="text-gold-200">escuchado, comprendido y acompañado</span>».
              </p>
            </blockquote>
          </Reveal>
        </section>

        {/* ───────────── ¿Con quién quieres conectar? ───────────── */}
        <section className="mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <Reveal className="mb-12 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.32em] text-gold-200/80">Conectar desde el corazón</p>
            <h2 className="mt-3 font-display text-4xl sm:text-5xl">{CONTENT.conexiones.titulo}</h2>
          </Reveal>
          <div className="grid gap-5 md:grid-cols-3">
            {CONTENT.conexiones.items.map((c, i) => {
              const Icon = [Users, House, Cross][i];
              return (
                <Reveal key={c.id} delay={i * 0.12}>
                  <div className="glass group h-full rounded-3xl p-8 transition-transform duration-500 hover:-translate-y-1">
                    <Icon className="h-8 w-8 text-gold-200 transition-transform duration-500 group-hover:scale-110" />
                    <h3 className="mt-5 font-display text-3xl">{c.nombre}</h3>
                    <p className="mt-3 leading-relaxed text-ivory/75">{c.texto}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* ───────────── Compartamos ───────────── */}
        <section className="mx-auto max-w-3xl px-6 py-20 text-center">
          <Reveal>
            <Gift className="mx-auto h-10 w-10 text-wine-400" />
            <h2 className="mt-5 font-display text-5xl">{CONTENT.compartamos.titulo}</h2>
            <p className="mt-5 text-xl leading-relaxed text-ivory/80">{CONTENT.compartamos.texto}</p>
          </Reveal>
        </section>

        {/* ───────────── Filipenses ───────────── */}
        <section className="relative px-6 pb-32 pt-16 text-center">
          <Reveal>
            <Ornament className="mb-10" />
            <p className="mx-auto max-w-3xl font-display text-[clamp(1.9rem,4vw,3.2rem)] italic leading-snug text-ivory">
              {CONTENT.versiculo.texto}
            </p>
            <p className="mt-6 text-sm font-semibold uppercase tracking-[0.35em] text-gold">{CONTENT.versiculo.cita}</p>
          </Reveal>
        </section>
      </main>

      <footer className="relative z-10 border-t border-gold/15 px-6 py-10 text-center">
        <BrandLine />
        <p className="mt-3 text-xs text-ivory/40">{CONTENT.titulo} · {CONTENT.temporada}</p>
      </footer>
    </div>
  );
}
