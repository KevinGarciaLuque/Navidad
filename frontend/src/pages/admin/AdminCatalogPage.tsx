import { ImagePlus, MessageCircle, Package, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router';
import { AdminShell } from '../../components/admin/AdminShell';
import { Action, Card, ConfirmAction, Field, Toggle } from '../../components/admin/ui';
import { adminApi } from '../../lib/adminApi';
import { useAdminSession } from '../../lib/adminSession';
import { compressImage } from '../../lib/image';
import { CATEGORIES, photoUrl, type Category, type Product, type ProductData } from '../../lib/rental';
import { toast, toastError } from '../../lib/toast';

const EMPTY: ProductData = {
  categoria: 'mobiliario',
  nombre: '',
  descripcion: '',
  incluye: [],
  precio: null,
  unidad: '',
  opciones: [],
  componentes: [],
  foto: '',
  porCantidad: true,
  activo: true,
  orden: 100,
};

const toPrice = (text: string) => {
  const digits = text.replace(/\D/g, '');
  return digits ? Number(digits) : null;
};

const data = ({ id: _id, precioSeparado: _separado, ...rest }: Product): ProductData => rest;

export function AdminCatalogPage() {
  const session = useAdminSession();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [whatsapp, setWhatsapp] = useState('');
  /** null = cerrado; id null = producto nuevo. */
  const [editing, setEditing] = useState<{ id: number | null; value: ProductData } | null>(null);

  const load = useCallback(
    () =>
      adminApi
        .catalog()
        .then((r) => {
          setProducts(r.productos);
          setWhatsapp(r.whatsapp);
        })
        .catch((e) => toastError(e, 'No se pudo cargar el catálogo')),
    [],
  );
  const platform = !!session && session.user.clienteId == null;
  useEffect(() => {
    if (platform) void load();
  }, [load, platform]);

  if (session && !platform) return <Navigate to="/admin" replace />;

  const open = (id: number | null, value: ProductData) => {
    setEditing({ id, value });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <AdminShell>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-200/75">Voilà</p>
          <h1 className="font-display text-4xl sm:text-5xl">Catálogo</h1>
        </div>
        {!editing && (
          <div className="flex flex-wrap gap-2">
            <Action icon={<Plus className="h-4 w-4" />} onClick={() => open(null, { ...EMPTY, categoria: 'combo', porCantidad: false })}>
              Nuevo combo
            </Action>
            <Action tone="gold" icon={<Plus className="h-4 w-4" />} onClick={() => open(null, EMPTY)}>
              Nuevo producto
            </Action>
          </div>
        )}
      </div>

      {editing && products ? (
        <ProductEditor
          key={editing.id ?? 'nuevo'}
          id={editing.id}
          initial={editing.value}
          products={products}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      ) : products === null ? (
        <div className="glass h-40 animate-pulse rounded-3xl" />
      ) : (
        <div className="space-y-5">
          <WhatsappCard saved={whatsapp} onSaved={setWhatsapp} />
          {(Object.keys(CATEGORIES) as Category[]).map((category) => {
            const list = products.filter((p) => p.categoria === category);
            if (!list.length) return null;
            return (
              <Card key={category} title={CATEGORIES[category]} icon={<Package className="h-5 w-5" />}>
                <ul className="divide-y divide-ivory/10">
                  {list.map((p) => (
                    <ProductRow key={`${p.id}-${p.precio}`} product={p} onEdit={() => open(p.id, data(p))} onChanged={load} />
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      )}
    </AdminShell>
  );
}

function WhatsappCard({ saved, onSaved }: { saved: string; onSaved: (v: string) => void }) {
  const [value, setValue] = useState(saved);
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await adminApi.saveCatalogSettings(value);
      setValue(r.whatsapp);
      onSaved(r.whatsapp);
      toast('WhatsApp guardado');
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="WhatsApp para reservas" icon={<MessageCircle className="h-5 w-5" />}>
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <div className="min-w-60 flex-1">
          <Field label="Número con código de país" hint="Ahí te llegan las reservas. Ejemplo: 504 9999 9999">
            <input className="input" type="tel" value={value} onChange={(e) => setValue(e.target.value)} />
          </Field>
        </div>
        <Action type="submit" tone="gold" busy={busy} className="mb-6">Guardar</Action>
      </form>
      {!saved && <p className="text-sm text-amber-200">Sin número, tus clientes no verán el botón de WhatsApp (las reservas sí quedan guardadas aquí).</p>}
    </Card>
  );
}

function ProductRow({ product: p, onEdit, onChanged }: { product: Product; onEdit: () => void; onChanged: () => void }) {
  const [price, setPrice] = useState(p.precio?.toString() ?? '');
  const [busy, setBusy] = useState(false);
  const changed = toPrice(price) !== p.precio;

  const savePrice = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminApi.updateProduct(p.id, { ...data(p), precio: toPrice(price) });
      toast(`Precio de ${p.nombre} guardado`);
      onChanged();
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    try {
      await adminApi.deleteProduct(p.id);
      toast('Producto eliminado');
      onChanged();
    } catch (err) {
      toastError(err);
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      {p.foto ? (
        <img src={photoUrl(p.foto)} alt="" className="h-14 w-16 rounded-xl object-cover" />
      ) : (
        <span className="flex h-14 w-16 items-center justify-center rounded-xl bg-ivory/5 text-ivory/40">
          <ImagePlus className="h-5 w-5" />
        </span>
      )}
      <div className="min-w-40 flex-1">
        <p className="font-semibold">{p.nombre}</p>
        <p className="text-xs text-ivory/55">
          {!p.activo && 'Oculto · '}
          {p.opciones.length
            ? p.opciones.map((o) => `${o.nombre}: ${o.precio === null ? 'a cotizar' : `L ${o.precio.toLocaleString('en-US')}`}`).join(' · ')
            : p.categoria === 'combo' && p.precio === null
              ? 'Precio: la suma de sus productos'
              : p.precio === null
                ? 'A cotizar'
                : p.unidad}
        </p>
      </div>
      {!p.opciones.length && (
        <form onSubmit={savePrice} className="flex items-center gap-2">
          <span className="text-ivory/60">L</span>
          <input
            className="input !w-28 !py-2"
            inputMode="numeric"
            placeholder="Precio"
            aria-label={`Precio de ${p.nombre}`}
            value={price}
            onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))}
          />
          {changed && <Action type="submit" tone="gold" small busy={busy}>Guardar</Action>}
        </form>
      )}
      <Action small icon={<Pencil className="h-3.5 w-3.5" />} onClick={onEdit}>Editar</Action>
      <ConfirmAction small tone="danger" icon={<Trash2 className="h-3.5 w-3.5" />} confirmText="¿Eliminar?" onConfirm={remove} aria-label={`Eliminar ${p.nombre}`}>
        Eliminar
      </ConfirmAction>
    </li>
  );
}

function ProductEditor({
  id,
  initial,
  products,
  onClose,
  onSaved,
}: {
  id: number | null;
  initial: ProductData;
  products: Product[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [includes, setIncludes] = useState(initial.incluye.join('\n'));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = <K extends keyof ProductData>(key: K, value: ProductData[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const isCombo = draft.categoria === 'combo';
  const parts = products.filter((p) => p.categoria !== 'combo');

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      set('foto', (await adminApi.uploadPhoto(await compressImage(file))).id);
    } catch (err) {
      toastError(err, 'No se pudo subir la foto');
    } finally {
      setUploading(false);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const body = { ...draft, incluye: includes.split('\n').map((l) => l.trim()).filter(Boolean) };
    try {
      if (id === null) await adminApi.createProduct(body);
      else await adminApi.updateProduct(id, body);
      toast('Guardado');
      onSaved();
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(false);
    }
  };

  const setPart = (index: number, patch: Partial<ProductData['componentes'][number]>) =>
    set('componentes', draft.componentes.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  const setOption = (index: number, patch: Partial<ProductData['opciones'][number]>) =>
    set('opciones', draft.opciones.map((o, i) => (i === index ? { ...o, ...patch } : o)));
  const firstOption = (productId: number) => parts.find((p) => p.id === productId)?.opciones[0]?.nombre ?? '';

  return (
    <Card title={id === null ? (isCombo ? 'Nuevo combo' : 'Nuevo producto') : `Editar ${initial.nombre}`}>
      <form onSubmit={save} className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Nombre">
            <input className="input" required maxLength={100} value={draft.nombre} onChange={(e) => set('nombre', e.target.value)} />
          </Field>
          <Field label="Sección">
            <select className="input [color-scheme:dark]" value={draft.categoria} onChange={(e) => set('categoria', e.target.value as Category)}>
              {Object.entries(CATEGORIES).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Descripción corta">
          <input className="input" maxLength={300} value={draft.descripcion} onChange={(e) => set('descripcion', e.target.value)} />
        </Field>

        {isCombo && (
          <fieldset className="min-w-0 space-y-2">
            <legend className="mb-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-gold-200/80">Productos del combo</legend>
            {draft.componentes.map((c, i) => {
              const part = parts.find((p) => p.id === c.productoId);
              return (
                <div key={i} className="flex flex-wrap items-center gap-1.5">
                  <input
                    className="input !w-16 !px-2 text-center"
                    inputMode="numeric"
                    aria-label="Cantidad"
                    value={c.cantidad || ''}
                    onChange={(e) => setPart(i, { cantidad: Number(e.target.value.replace(/\D/g, '')) })}
                  />
                  <select
                    className="input !w-auto min-w-0 flex-1 basis-32 !px-2 [color-scheme:dark]"
                    aria-label="Producto"
                    value={c.productoId}
                    onChange={(e) => setPart(i, { productoId: Number(e.target.value), opcion: firstOption(Number(e.target.value)) })}
                  >
                    {parts.map((p) => (
                      <option key={p.id} value={p.id}>{p.nombre}</option>
                    ))}
                  </select>
                  {!!part?.opciones.length && (
                    <select className="input !w-auto [color-scheme:dark]" aria-label="Opción" value={c.opcion} onChange={(e) => setPart(i, { opcion: e.target.value })}>
                      {part.opciones.map((o) => (
                        <option key={o.nombre} value={o.nombre}>{o.nombre}</option>
                      ))}
                    </select>
                  )}
                  <Action small icon={<X className="h-3.5 w-3.5" />} aria-label="Quitar del combo" onClick={() => set('componentes', draft.componentes.filter((_, j) => j !== i))} />
                </div>
              );
            })}
            {parts.length > 0 && (
              <Action
                small
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => set('componentes', [...draft.componentes, { productoId: parts[0].id, opcion: firstOption(parts[0].id), cantidad: 1 }])}
              >
                Agregar producto al combo
              </Action>
            )}
          </fieldset>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="Precio en lempiras"
            hint={
              draft.opciones.length
                ? 'Cada opción tiene su propio precio (abajo).'
                : isCombo
                  ? 'Pon el precio especial del combo. Vacío = la suma de sus productos.'
                  : 'Vacío = «A cotizar».'
            }
          >
            <input
              className="input"
              inputMode="numeric"
              disabled={draft.opciones.length > 0}
              value={draft.precio ?? ''}
              onChange={(e) => set('precio', toPrice(e.target.value))}
            />
          </Field>
          <Field label="Se cobra por" hint="Ejemplos: c/u, 5 horas, por evento">
            <input className="input" maxLength={40} value={draft.unidad} onChange={(e) => set('unidad', e.target.value)} />
          </Field>
        </div>

        {!isCombo && (
          <fieldset className="min-w-0 space-y-2">
            <legend className="mb-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-gold-200/80">Opciones (tamaños o cantidades con distinto precio)</legend>
            {draft.opciones.map((o, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <input className="input !w-auto min-w-40 flex-1" required maxLength={60} placeholder="Ej. 5 × 5 m" aria-label="Nombre de la opción" value={o.nombre} onChange={(e) => setOption(i, { nombre: e.target.value })} />
                <input className="input !w-32" inputMode="numeric" placeholder="Precio" aria-label="Precio de la opción" value={o.precio ?? ''} onChange={(e) => setOption(i, { precio: toPrice(e.target.value) })} />
                <Action small icon={<X className="h-3.5 w-3.5" />} aria-label="Quitar opción" onClick={() => set('opciones', draft.opciones.filter((_, j) => j !== i))} />
              </div>
            ))}
            <Action small icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set('opciones', [...draft.opciones, { nombre: '', precio: null }])}>
              Agregar opción
            </Action>
          </fieldset>
        )}

        <Field label={isCombo ? 'Extras que incluye (uno por línea)' : 'Qué incluye (uno por línea)'}>
          <textarea className="input min-h-24" value={includes} onChange={(e) => setIncludes(e.target.value)} />
        </Field>

        <div className="flex flex-wrap items-center gap-3">
          {draft.foto && <img src={photoUrl(draft.foto)} alt="Foto actual" className="h-24 w-32 rounded-xl object-cover" />}
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-ivory/5 px-5 py-2.5 text-sm font-semibold ring-1 ring-ivory/15 hover:bg-ivory/10">
            <ImagePlus className="h-4 w-4" />
            {uploading ? 'Subiendo…' : draft.foto ? 'Cambiar foto' : 'Subir foto'}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(e) => void upload(e.target.files?.[0])} />
          </label>
          {draft.foto && <Action small onClick={() => set('foto', '')}>Quitar foto</Action>}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <Toggle label="El cliente elige cuántos" description="Para mesas, sillas, manteles…" checked={draft.porCantidad} onChange={(v) => set('porCantidad', v)} />
          <Toggle label="Visible en la página" checked={draft.activo} onChange={(v) => set('activo', v)} />
        </div>

        <div className="flex flex-wrap gap-2">
          <Action type="submit" tone="gold" busy={busy} disabled={uploading}>Guardar</Action>
          <Action onClick={onClose}>Cancelar</Action>
        </div>
      </form>
    </Card>
  );
}
