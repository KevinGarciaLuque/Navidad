import { useCallback, useEffect, useState } from 'react';
import { request } from './api';
import type { Catalog } from './rental';

let cache: Catalog | null = null;

/** Catálogo público. Muestra lo último que se vio mientras trae los precios actuales. */
export function useCatalog() {
  const [catalog, setCatalog] = useState(cache);
  const [error, setError] = useState('');

  const reload = useCallback(() => {
    setError('');
    request<Catalog>('/public/catalog')
      .then((c) => {
        cache = c;
        setCatalog(c);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(reload, [reload]);

  return { catalog, error, reload };
}
