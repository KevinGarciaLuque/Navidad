import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { useCart } from '../../lib/cart';
import { cartLines, cartTotal, totalLabel, type Catalog, type Category } from '../../lib/rental';
import { ProductCard } from './ProductCard';

export function CatalogStatus({ error, onRetry }: { error: string; onRetry: () => void }) {
  if (!error) {
    return (
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Cargando catálogo">
        {[0, 1, 2].map((i) => (
          <div key={i} className="glass h-80 animate-pulse rounded-3xl" />
        ))}
      </div>
    );
  }
  return (
    <div className="glass rounded-3xl p-8 text-center">
      <p className="text-ivory/75">{error}</p>
      <button type="button" onClick={onRetry} className="mt-4 rounded-full bg-gold px-6 py-2.5 font-semibold text-forest">
        Intentar de nuevo
      </button>
    </div>
  );
}

export function ProductGrid({ catalog, category }: { catalog: Catalog; category: Category }) {
  const products = catalog.productos.filter((p) => p.categoria === category);
  if (!products.length) return <p className="text-center text-ivory/60">Pronto tendremos opciones aquí.</p>;
  return (
    <div className="flex flex-wrap justify-center gap-5">
      {products.map((p) => (
        <div key={p.id} className="w-full sm:w-[calc(50%-0.625rem)] lg:w-[calc(33.333%-0.84rem)]">
          <ProductCard product={p} />
        </div>
      ))}
    </div>
  );
}

/** Barra fija con el total, para no perder de vista lo que se lleva elegido. */
export function CartBar({ catalog }: { catalog: Catalog }) {
  const lines = cartLines(useCart(), catalog.productos);
  if (!lines.length) return null;
  return (
    <div className="sticky bottom-0 z-30 border-t border-gold/25 bg-forest-900/95 px-4 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
        <p className="text-sm">
          <span className="block text-ivory/60">
            {lines.length} {lines.length === 1 ? 'producto' : 'productos'}
          </span>
          <strong className="text-lg">{totalLabel(cartTotal(lines))}</strong>
        </p>
        <Link to="/reservar" className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 font-semibold text-forest hover:brightness-110">
          Reservar <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
