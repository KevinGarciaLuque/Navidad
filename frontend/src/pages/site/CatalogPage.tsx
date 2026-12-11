import { CartBar, CatalogStatus, ProductGrid } from '../../components/site/ProductGrid';
import { SiteLayout } from '../../components/site/SiteLayout';
import { BRAND, type Category } from '../../lib/rental';
import { useCatalog } from '../../lib/useCatalog';

const PAGES = {
  mobiliario: {
    title: 'Mobiliario',
    intro: 'Elige cuántas mesas, sillas y manteles necesitas.',
    sections: [{ category: 'mobiliario', heading: '' }],
  },
  show: {
    title: 'Audio y show',
    intro: 'La música, las luces y los momentos que tus invitados van a recordar.',
    sections: [
      { category: 'audio', heading: 'Paquetes de audio' },
      { category: 'show', heading: 'Show y efectos' },
    ],
  },
  combos: {
    title: 'Combos',
    intro: 'Varios servicios en un solo paquete. También puedes armar el tuyo: agrega lo que quieras de cada sección y reserva todo junto.',
    sections: [{ category: 'combo', heading: '' }],
  },
} satisfies Record<string, { title: string; intro: string; sections: { category: Category; heading: string }[] }>;

export function CatalogPage({ page }: { page: keyof typeof PAGES }) {
  const { title, intro, sections } = PAGES[page];
  const { catalog, error, reload } = useCatalog();

  return (
    <SiteLayout title={`${title} · ${BRAND}`}>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-5">
        <h1 className="text-center font-voila text-5xl italic text-gold-200 sm:text-6xl">{title}</h1>
        <p className="mx-auto mt-3 max-w-xl text-center text-ivory/70">{intro}</p>
        {!catalog ? (
          <div className="mt-10">
            <CatalogStatus error={error} onRetry={reload} />
          </div>
        ) : (
          sections.map((s) => (
            <section key={s.category} className="mt-10">
              {s.heading && <h2 className="mb-5 text-center font-voila text-3xl">{s.heading}</h2>}
              <ProductGrid catalog={catalog} category={s.category} />
            </section>
          ))
        )}
      </div>
      {catalog && <CartBar catalog={catalog} />}
    </SiteLayout>
  );
}
