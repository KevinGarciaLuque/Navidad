import { Armchair, ArrowRight, ArrowUpRight, Camera, Gift, Mail, Music } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router';
import { CartBar, ProductGrid } from '../../components/site/ProductGrid';
import { SiteLayout } from '../../components/site/SiteLayout';
import { VoilaLogo } from '../../components/site/VoilaLogo';
import { Reveal } from '../../components/ui/Reveal';
import { BRAND, BRAND_TAGLINE, PHOTOGRAPHY_URL } from '../../lib/rental';
import { useCatalog } from '../../lib/useCatalog';

const SERVICES = [
  { icon: Armchair, title: 'Mobiliario', text: 'Mesas, sillas y manteles, en la cantidad que necesites.', to: '/mobiliario' },
  { icon: Music, title: 'Audio y show', text: 'DJ, luces, pista, pirotecnia fría y cámara 360.', to: '/audio-y-show' },
  { icon: Gift, title: 'Combos', text: 'Varios servicios juntos en un solo paquete.', to: '/combos' },
  { icon: Camera, title: 'Fotografía', text: 'Conoce nuestro estudio y su trabajo.', href: PHOTOGRAPHY_URL },
  { icon: Mail, title: 'Invitaciones digitales', text: 'Con música, confirmaciones y muro de buenos deseos.', to: '/invitaciones' },
];

const STEPS = [
  { title: 'Elige', text: 'Agrega lo que necesitas y mira el total al instante.' },
  { title: 'Reserva', text: 'Dinos la fecha y el lugar de tu evento.' },
  { title: 'Celebra', text: 'Confirmamos contigo y nos encargamos del resto.' },
];

const primary = 'inline-flex items-center gap-2 rounded-full bg-gold px-8 py-4 font-semibold text-forest transition hover:-translate-y-0.5 hover:brightness-110';
const secondary = 'inline-flex items-center gap-2 rounded-full px-8 py-4 font-semibold text-ivory ring-1 ring-gold/40 transition hover:bg-ivory/10';

export function HomePage() {
  const { catalog } = useCatalog();
  const hasCombos = catalog?.productos.some((p) => p.categoria === 'combo');

  return (
    <SiteLayout title={`${BRAND} · ${BRAND_TAGLINE}`}>
      <header className="relative flex min-h-[78svh] items-center justify-center overflow-hidden px-5 py-20 text-center">
        <img src="/rentas/pirotecnia.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-55" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgb(12_11_10/0.72),rgb(12_11_10/0.35)_55%,#0c0b0a_100%)]" />
        <motion.div className="relative" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}>
          <h1>
            <VoilaLogo className="text-[clamp(6rem,24vw,13rem)]" tagline />
          </h1>
          <p className="mx-auto mt-8 max-w-lg text-lg text-ivory/80">
            Renta mesas, sillas, audio y todo lo que tu celebración necesita, en un solo lugar.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to="/mobiliario" className={primary}>
              Armar mi evento <ArrowRight className="h-5 w-5" />
            </Link>
            <Link to="/combos" className={secondary}>
              Ver combos
            </Link>
          </div>
        </motion.div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-center font-voila text-4xl italic text-gold-200 sm:text-5xl">Nuestros servicios</h2>
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          {SERVICES.map((s, i) => {
            const body = (
              <>
                <s.icon className="h-9 w-9 text-gold" strokeWidth={1.3} />
                <h3 className="mt-4 flex items-center gap-1.5 font-voila text-3xl">
                  {s.title} {s.href && <ArrowUpRight className="h-5 w-5" />}
                </h3>
                <p className="mt-1 text-sm text-ivory/65">{s.text}</p>
              </>
            );
            const card = 'glass flex h-full flex-col items-center rounded-3xl p-7 text-center transition hover:-translate-y-1';
            return (
              <Reveal key={s.title} delay={(i % 3) * 0.08} className="w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.7rem)]">
                {s.href ? (
                  <a href={s.href} target="_blank" rel="noreferrer" className={card}>{body}</a>
                ) : (
                  <Link to={s.to!} className={card}>{body}</Link>
                )}
              </Reveal>
            );
          })}
        </div>
      </section>

      {catalog && hasCombos && (
        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="mb-10 text-center font-voila text-4xl italic text-gold-200 sm:text-5xl">Todo en un paquete</h2>
          <ProductGrid catalog={catalog} category="combo" />
        </section>
      )}

      <section className="mx-auto max-w-5xl px-5 py-16 text-center">
        <h2 className="font-voila text-4xl italic text-gold-200 sm:text-5xl">Así de fácil</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.12}>
              <div className="glass h-full rounded-3xl p-7">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-gold/60 font-voila text-2xl text-gold-200">{i + 1}</span>
                <h3 className="mt-4 font-voila text-3xl">{s.title}</h3>
                <p className="mt-2 text-ivory/70">{s.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>
      {catalog && <CartBar catalog={catalog} />}
    </SiteLayout>
  );
}
