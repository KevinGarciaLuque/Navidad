import { Armchair, Check, Gift, Minus, Music, Plus, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { cart, useCart } from '../../lib/cart';
import { money, photoUrl, priceLabel, unitPrice, type Product } from '../../lib/rental';

const ICONS = { mobiliario: Armchair, audio: Music, show: Sparkles, combo: Gift };

export function Stepper({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const button = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full ring-1 ring-gold/40 transition hover:bg-ivory/10 disabled:opacity-30';
  return (
    <div className="flex items-center gap-2">
      <button type="button" className={button} onClick={() => onChange(value - 1)} disabled={value <= 0} aria-label={`Quitar uno de ${label}`}>
        <Minus className="h-4 w-4" />
      </button>
      <input
        className="input !w-20 !px-2 !py-2 text-center"
        inputMode="numeric"
        aria-label={`Cantidad de ${label}`}
        value={value || ''}
        placeholder="0"
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '')))}
      />
      <button type="button" className={button} onClick={() => onChange(value + 1)} aria-label={`Agregar uno de ${label}`}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

export function ProductCard({ product: p }: { product: Product }) {
  const items = useCart();
  const chosen = items.find((i) => i.productoId === p.id);
  const [selected, setOption] = useState(chosen?.opcion ?? '');
  // Si la opción guardada ya no existe (cambió el catálogo), se usa la primera.
  const option = p.opciones.some((o) => o.nombre === selected) ? selected : (p.opciones[0]?.nombre ?? '');
  const quantity = items.find((i) => i.productoId === p.id && i.opcion === option)?.cantidad ?? 0;
  const price = unitPrice(p, option);
  const saving = p.categoria === 'combo' && p.precio !== null && p.precioSeparado != null ? p.precioSeparado - p.precio : 0;
  const Icon = ICONS[p.categoria];

  return (
    <article className="glass flex h-full flex-col overflow-hidden rounded-3xl text-left" aria-label={p.nombre}>
      {p.foto ? (
        <img src={photoUrl(p.foto)} alt={p.nombre} loading="lazy" className="aspect-[4/3] w-full object-cover" />
      ) : (
        <div className="flex aspect-[4/3] items-center justify-center bg-gold/5">
          <Icon className="h-14 w-14 text-gold/60" strokeWidth={1} />
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-voila text-3xl leading-tight text-gold-200">{p.nombre}</h3>
        {p.descripcion && <p className="mt-1 text-sm text-ivory/65">{p.descripcion}</p>}

        {p.incluye.length > 0 && (
          <details className="mt-3 text-sm" open={p.categoria === 'combo'}>
            <summary className="cursor-pointer font-semibold text-ivory/80 hover:text-gold-200">Qué incluye</summary>
            <ul className="mt-2 space-y-1 text-ivory/70">
              {p.incluye.map((line, i) => (
                <li key={i} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" /> {line}
                </li>
              ))}
            </ul>
          </details>
        )}

        <div className="mt-auto pt-4">
          {p.opciones.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2" role="radiogroup" aria-label={`Opciones de ${p.nombre}`}>
              {p.opciones.map((o) => {
                const added = items.some((i) => i.productoId === p.id && i.opcion === o.nombre);
                return (
                  <button
                    key={o.nombre}
                    type="button"
                    role="radio"
                    aria-checked={option === o.nombre}
                    onClick={() => setOption(o.nombre)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition ${
                      option === o.nombre ? 'bg-gold text-forest ring-gold' : 'text-ivory/75 ring-ivory/20 hover:ring-gold/50'
                    }`}
                  >
                    {o.nombre}
                    {added && ' ✓'}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-2xl font-semibold">{priceLabel(price)}</span>
            {price !== null && p.unidad && <span className="text-sm text-ivory/55">{p.unidad}</span>}
            {saving > 0 && (
              <span className="text-sm text-ivory/55">
                <s>{money(p.precioSeparado!)}</s> <strong className="text-emerald-300">Ahorras {money(saving)}</strong>
              </span>
            )}
          </div>

          <div className="mt-3">
            {p.porCantidad ? (
              <Stepper value={quantity} label={p.nombre} onChange={(n) => cart.setQuantity(p.id, option, n)} />
            ) : (
              <button
                type="button"
                aria-pressed={quantity > 0}
                onClick={() => cart.setQuantity(p.id, option, quantity ? 0 : 1)}
                className={`inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 font-semibold transition ${
                  quantity ? 'bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-300/40' : 'bg-gold text-forest hover:brightness-110'
                }`}
              >
                {quantity ? (
                  <>
                    <Check className="h-4 w-4" /> En tu reserva · Quitar
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" /> Agregar
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
