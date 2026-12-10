import { CalendarPlus, Check, Clock, Copy, Gift, MapPin, MessageCircle, Navigation, Shirt } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { formatDate, mapQuery, spotifyEmbed, videoEmbed, whatsappLink, type InvitationContent } from '../../lib/invitation';
import { Reveal } from '../ui/Reveal';
import { Flourish } from './Decor';

export const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-full bg-(--accent) px-6 py-3 text-sm font-semibold text-(--on-accent) shadow-lg transition hover:brightness-110 active:scale-95 disabled:opacity-50';
export const outlineClass =
  'inline-flex items-center justify-center gap-2 rounded-full border border-(--accent) px-5 py-2.5 text-sm font-semibold text-(--accent) transition hover:bg-(--accent) hover:text-(--on-accent)';
export const cardClass = 'rounded-3xl border border-(--line)/40 bg-(--card) p-6 shadow-[0_20px_50px_-30px_rgba(0,0,0,.35)]';

export function Section({ title, kicker, children, alt }: { title?: string; kicker?: string; children: ReactNode; alt?: boolean }) {
  return (
    <section className={`px-6 py-16 text-center ${alt ? 'bg-(--bg-alt)' : ''}`}>
      <div className="mx-auto max-w-xl">
        {title && (
          <Reveal>
            {kicker && <p className="text-[0.65rem] font-semibold uppercase tracking-[0.35em] text-(--soft)">{kicker}</p>}
            <h2 className="mt-2 font-display text-4xl text-(--ink) sm:text-5xl">{title}</h2>
            <Flourish className="mb-9 mt-4" />
          </Reveal>
        )}
        {children}
      </div>
    </section>
  );
}

export function Countdown({ fecha }: { fecha: string }) {
  const target = formatDate(fecha)?.date.getTime() ?? 0;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, target - now);
  if (!target) return null;
  if (left === 0) return <p className="font-display text-4xl italic text-(--accent)">¡Llegó el gran día!</p>;
  const parts = [
    { n: Math.floor(left / 86_400_000), label: 'Días' },
    { n: Math.floor(left / 3_600_000) % 24, label: 'Horas' },
    { n: Math.floor(left / 60_000) % 60, label: 'Min' },
    { n: Math.floor(left / 1000) % 60, label: 'Seg' },
  ];
  return (
    <div className="grid grid-cols-4 gap-3" role="timer">
      {parts.map((p, i) => (
        <Reveal key={p.label} delay={i * 0.12}>
          <div className="overflow-hidden rounded-t-full rounded-b-2xl border border-(--line)/60 bg-(--card) pb-3 pt-5">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={p.n}
                className="block font-display text-3xl tabular-nums text-(--accent) sm:text-4xl"
                initial={{ y: -14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 14, opacity: 0 }}
              >
                {p.n}
              </motion.span>
            </AnimatePresence>
            <span className="text-[0.6rem] uppercase tracking-[0.2em] text-(--soft)">{p.label}</span>
          </div>
        </Reveal>
      ))}
    </div>
  );
}

/** Enlace para agregar el evento al calendario de Google. */
function calendarLink(c: InvitationContent) {
  const d = formatDate(c.fecha)?.date;
  if (!d) return null;
  const stamp = (x: Date) => x.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${c.encabezado} · ${c.titulo}`,
    dates: `${stamp(d)}/${stamp(new Date(d.getTime() + 4 * 3_600_000))}`,
    location: mapQuery(c),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export function Details({ c }: { c: InvitationContent }) {
  const fecha = formatDate(c.fecha);
  const calendar = calendarLink(c);
  const items = [
    fecha && { icon: Clock, label: 'Cuándo', text: `${fecha.largo}`, sub: fecha.hora },
    (c.lugar.nombre || c.lugar.direccion) && { icon: MapPin, label: 'Dónde', text: c.lugar.nombre || c.lugar.direccion, sub: c.lugar.nombre ? c.lugar.direccion : '' },
    c.vestimenta && { icon: Shirt, label: 'Código de vestimenta', text: c.vestimenta, sub: '' },
  ].filter(Boolean) as { icon: typeof Clock; label: string; text: string; sub: string }[];

  return (
    <div className="space-y-4">
      {items.map((it, i) => (
        <Reveal key={it.label} delay={i * 0.1}>
          <div className={cardClass}>
            <it.icon className="mx-auto h-7 w-7 text-(--accent)" strokeWidth={1.4} />
            <p className="mt-3 text-[0.62rem] font-semibold uppercase tracking-[0.3em] text-(--soft)">{it.label}</p>
            <p className="mt-1 font-display text-2xl text-(--ink) first-letter:uppercase">{it.text}</p>
            {it.sub && <p className="mt-1 text-sm text-(--soft)">{it.sub}</p>}
          </div>
        </Reveal>
      ))}
      {calendar && (
        <Reveal>
          <a href={calendar} target="_blank" rel="noreferrer" className={outlineClass}>
            <CalendarPlus className="h-4 w-4" /> Agendar en mi calendario
          </a>
        </Reveal>
      )}
    </div>
  );
}

export function Itinerary({ items }: { items: InvitationContent['itinerario'] }) {
  return (
    <ol className="relative mx-auto max-w-sm text-left">
      <motion.span
        className="absolute bottom-3 left-[5.25rem] top-3 w-px origin-top bg-(--line)"
        initial={{ scaleY: 0 }}
        whileInView={{ scaleY: 1 }}
        viewport={{ once: true, margin: '-15% 0px' }}
        transition={{ duration: 1.8, ease: 'easeInOut' }}
      />
      {items.map((it, i) => (
        <li key={i}>
          <Reveal delay={i * 0.08} className="relative grid grid-cols-[4.5rem_1.5rem_1fr] items-start py-4">
            <span className="pt-0.5 text-right text-sm font-semibold tabular-nums text-(--accent)">{it.hora}</span>
            <span className="mx-auto mt-1.5 h-3 w-3 rotate-45 border border-(--line) bg-(--card)" />
            <span className="pl-2">
              <span className="block font-display text-2xl leading-tight text-(--ink)">{it.titulo}</span>
              {it.detalle && <span className="block text-sm text-(--soft)">{it.detalle}</span>}
            </span>
          </Reveal>
        </li>
      ))}
    </ol>
  );
}

export function MapBlock({ c }: { c: InvitationContent }) {
  const q = mapQuery(c);
  const google = c.lugar.enlaceMapa || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
  return (
    <Reveal>
      {q && (
        <iframe
          title="Mapa del lugar"
          src={`https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed`}
          className="h-64 w-full rounded-3xl border border-(--line)/50"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      )}
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <a href={google} target="_blank" rel="noreferrer" className={buttonClass}>
          <MapPin className="h-4 w-4" /> Cómo llegar
        </a>
        {q && (
          <a href={`https://waze.com/ul?q=${encodeURIComponent(q)}&navigate=yes`} target="_blank" rel="noreferrer" className={outlineClass}>
            <Navigation className="h-4 w-4" /> Abrir en Waze
          </a>
        )}
      </div>
    </Reveal>
  );
}

export function Video({ url }: { url: string }) {
  const src = videoEmbed(url);
  if (!src) return null;
  const vertical = url.includes('/shorts/');
  return (
    <Reveal>
      <iframe
        title="Video del evento"
        src={src}
        className={`mx-auto rounded-3xl shadow-xl ${vertical ? 'aspect-[9/16] w-72' : 'aspect-video w-full'}`}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        loading="lazy"
      />
    </Reveal>
  );
}

export function Playlist({ url }: { url: string }) {
  const src = spotifyEmbed(url);
  if (!src) return null;
  return (
    <Reveal>
      <iframe title="Playlist de Spotify" src={src} className="h-[352px] w-full rounded-2xl" allow="encrypted-media" loading="lazy" />
    </Reveal>
  );
}

function CopyButton({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        });
      }}
      className={outlineClass}
    >
      {done ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {done ? 'Copiado' : 'Copiar número'}
    </button>
  );
}

export function Gifts({ regalos }: { regalos: InvitationContent['regalos'] }) {
  const [open, setOpen] = useState(false);
  return (
    <Reveal>
      <Gift className="mx-auto h-10 w-10 text-(--accent)" strokeWidth={1.2} />
      <p className="mx-auto mt-4 max-w-md text-(--soft)">
        {regalos.texto || 'Tu presencia es nuestro mejor regalo. Si deseas tener un detalle, aquí te dejamos los datos.'}
      </p>
      {regalos.cuentas.length > 0 && (
        <button type="button" onClick={() => setOpen((o) => !o)} className={`${buttonClass} mt-6`} aria-expanded={open}>
          {open ? 'Ocultar datos' : 'Ver datos bancarios'}
        </button>
      )}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="space-y-3 pt-6">
              {regalos.cuentas.map((a, i) => (
                <div key={i} className={cardClass}>
                  <p className="font-display text-2xl text-(--ink)">{a.banco}</p>
                  {a.tipo && <p className="text-xs uppercase tracking-[0.2em] text-(--soft)">{a.tipo}</p>}
                  <p className="mt-2 font-mono text-lg tracking-wider text-(--ink)">{a.numero}</p>
                  <p className="mb-4 text-sm text-(--soft)">{a.titular}</p>
                  {a.numero && <CopyButton value={a.numero} />}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Reveal>
  );
}

export function WhatsApp({ whatsapp }: { whatsapp: InvitationContent['whatsapp'] }) {
  return (
    <Reveal>
      <p className="mb-5 text-(--soft)">¿Tienes alguna duda? Escríbenos.</p>
      <a href={whatsappLink(whatsapp.numero, whatsapp.mensaje)} target="_blank" rel="noreferrer" className={buttonClass}>
        <MessageCircle className="h-5 w-5" /> Escribir por WhatsApp
      </a>
    </Reveal>
  );
}
