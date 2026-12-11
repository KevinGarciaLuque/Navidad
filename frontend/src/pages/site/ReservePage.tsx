import { CheckCircle2, Loader2, MessageCircle, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { DateInput } from '../../components/admin/DateTimeField';
import { Field } from '../../components/admin/ui';
import { Stepper } from '../../components/site/ProductCard';
import { CatalogStatus } from '../../components/site/ProductGrid';
import { SiteLayout } from '../../components/site/SiteLayout';
import { request } from '../../lib/api';
import { cart, useCart } from '../../lib/cart';
import { BRAND, cartLines, cartTotal, money, reservationWhatsapp, shortDate, totalLabel, type Reservation } from '../../lib/rental';
import { useCatalog } from '../../lib/useCatalog';
import { uuid } from '../../lib/uuid';

const button =
  'inline-flex w-full items-center justify-center gap-2 rounded-full bg-gold px-6 py-4 font-semibold text-forest transition hover:brightness-110 disabled:opacity-50';

export function ReservePage() {
  const { catalog, error: catalogError, reload } = useCatalog();
  const items = useCart();
  const [form, setForm] = useState({ nombre: '', telefono: '', fecha: '', lugar: '', notas: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<Reservation | null>(null);

  const lines = catalog ? cartLines(items, catalog.productos) : [];
  const payload = JSON.stringify({
    ...form,
    items: lines.map(({ productoId, opcion, cantidad }) => ({ productoId, opcion, cantidad })),
  });
  // Mismo pedido = mismo identificador: reintentar tras un fallo de red no crea dos reservas.
  const attempt = useMemo(() => ({ payload, id: uuid() }), [payload]);

  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const today = new Date().toLocaleDateString('en-CA');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.fecha) return setError('Elige la fecha del evento');
    setSending(true);
    setError('');
    try {
      const { reservation } = await request<{ reservation: Reservation }>('/public/reservations', {
        method: 'POST',
        body: JSON.stringify({ ...JSON.parse(attempt.payload), identificadorEnvio: attempt.id }),
      });
      setDone(reservation);
      cart.clear();
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError((err as Error).message);
      reload();
    } finally {
      setSending(false);
    }
  };

  return (
    <SiteLayout title={`Mi reserva · ${BRAND}`}>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-5">
        {done ? (
          <div className="glass mx-auto max-w-lg rounded-3xl p-8 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-300" strokeWidth={1.4} />
            <h1 className="mt-4 font-voila text-4xl italic text-gold-200">¡Voilà! Recibimos tu reserva</h1>
            <p className="mt-3 text-ivory/75">
              Número <strong>{done.codigo}</strong> para el {shortDate(done.fecha)}. Total estimado: <strong>{totalLabel(done)}</strong>.
            </p>
            {catalog?.whatsapp ? (
              <>
                <p className="mt-2 text-ivory/75">Envíanosla por WhatsApp para confirmarla más rápido.</p>
                <a href={reservationWhatsapp(catalog.whatsapp, done)} target="_blank" rel="noreferrer" className={`${button} mt-6`}>
                  <MessageCircle className="h-5 w-5" /> Enviar por WhatsApp
                </a>
              </>
            ) : (
              <p className="mt-2 text-ivory/75">Te contactaremos al {done.telefono} para confirmar la disponibilidad.</p>
            )}
            <Link to="/" className="mt-5 inline-block text-sm font-semibold text-gold-200 underline-offset-4 hover:underline">
              Volver al inicio
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-center font-voila text-5xl italic text-gold-200">Mi reserva</h1>
            {!catalog ? (
              <div className="mt-10">
                <CatalogStatus error={catalogError} onRetry={reload} />
              </div>
            ) : !lines.length ? (
              <div className="glass mx-auto mt-10 max-w-lg rounded-3xl p-8 text-center">
                <p className="text-ivory/75">Todavía no has agregado nada.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Link to="/mobiliario" className="rounded-full bg-gold px-6 py-3 font-semibold text-forest">Ver mobiliario</Link>
                  <Link to="/combos" className="rounded-full px-6 py-3 font-semibold ring-1 ring-gold/40">Ver combos</Link>
                </div>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
                <section className="glass rounded-3xl p-5 sm:p-6" aria-label="Lo que vas a reservar">
                  <ul className="divide-y divide-gold/15">
                    {lines.map((l) => (
                      <li key={`${l.productoId}|${l.opcion}`} className="py-4 first:pt-0">
                        <div className="flex justify-between gap-4">
                          <p>
                            <span className="font-voila text-2xl">{l.product.nombre}</span>
                            {l.opcion && <span className="block text-sm text-ivory/60">{l.opcion}</span>}
                          </p>
                          <p className="whitespace-nowrap font-semibold">{l.precio === null ? 'A cotizar' : money(l.precio * l.cantidad)}</p>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-3">
                          {l.product.porCantidad ? (
                            <Stepper value={l.cantidad} label={l.product.nombre} onChange={(n) => cart.setQuantity(l.productoId, l.opcion, n)} />
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            onClick={() => cart.setQuantity(l.productoId, l.opcion, 0)}
                            className="inline-flex items-center gap-1.5 text-sm text-ivory/55 hover:text-rose-200"
                          >
                            <Trash2 className="h-4 w-4" /> Quitar
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-gold/40 pt-4">
                    <span className="text-ivory/70">Total estimado</span>
                    <strong className="text-2xl">{totalLabel(cartTotal(lines))}</strong>
                  </div>
                  <p className="mt-2 text-xs text-ivory/50">El precio final se confirma contigo, según disponibilidad y transporte.</p>
                </section>

                <form onSubmit={submit} className="glass space-y-4 rounded-3xl p-5 sm:p-6">
                  <h2 className="font-voila text-3xl">Datos de tu evento</h2>
                  <Field label="Tu nombre">
                    <input className="input" required minLength={3} maxLength={100} autoComplete="name" value={form.nombre} onChange={(e) => set('nombre')(e.target.value)} />
                  </Field>
                  <Field label="Teléfono o WhatsApp">
                    <input className="input" required type="tel" minLength={8} maxLength={30} autoComplete="tel" value={form.telefono} onChange={(e) => set('telefono')(e.target.value)} />
                  </Field>
                  <Field label="Fecha del evento">
                    <DateInput required min={today} value={form.fecha} onChange={set('fecha')} />
                  </Field>
                  <Field label="Lugar del evento">
                    <input className="input" required minLength={3} maxLength={200} placeholder="Salón, colonia y ciudad" value={form.lugar} onChange={(e) => set('lugar')(e.target.value)} />
                  </Field>
                  <Field label="Notas (opcional)">
                    <textarea className="input min-h-20" maxLength={500} placeholder="Hora, color de manteles, tipo de evento…" value={form.notas} onChange={(e) => set('notas')(e.target.value)} />
                  </Field>
                  {error && <p className="rounded-2xl bg-rose-500/15 px-4 py-3 text-sm text-rose-100" role="alert">{error}</p>}
                  <button type="submit" className={button} disabled={sending}>
                    {sending && <Loader2 className="h-4 w-4 animate-spin" />} Reservar
                  </button>
                </form>
              </div>
            )}
          </>
        )}
      </div>
    </SiteLayout>
  );
}
