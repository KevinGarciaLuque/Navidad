import { CalendarDays, Eye, Gift, ImagePlus, ListOrdered, LoaderCircle, MessageCircle, Music, Palette, Plus, Save, ToggleRight, Trash2, UserCheck } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type ReactNode } from 'react';
import { adminApi } from '../../../lib/adminApi';
import { EVENT_TYPES, eventMusic, fileUrl, invitationUrl, THEMES, type EventType, type Invitation, type InvitationContent, type ModuleKey, type Theme } from '../../../lib/invitation';
import { toast, toastError } from '../../../lib/toast';
import { DateInput, DateTimeField } from '../DateTimeField';
import { Action, Card, Field, Toggle } from '../ui';

const MODULE_LABELS: Record<ModuleKey, [string, string]> = {
  sobre: ['Sobre animado', 'La invitación empieza con un sobre que se abre'],
  cuentaRegresiva: ['Cuenta regresiva', 'Días, horas y minutos que faltan'],
  detalles: ['Fecha, lugar y vestimenta', 'Con botón para agendar en el calendario'],
  itinerario: ['Itinerario', 'Programa del día'],
  mapa: ['Mapa de navegación', 'Google Maps y Waze'],
  video: ['Video del evento', 'YouTube o Vimeo'],
  galeria: ['Galería de fotos', 'Estilo historias'],
  musica: ['Música de fondo', 'Suena al abrir el sobre'],
  playlist: ['Playlist de Spotify', ''],
  confirmacion: ['Confirmación de asistencia', 'Con número de acompañantes'],
  muro: ['Muro del corazón', 'Post-it de buenos deseos'],
  regalos: ['Datos bancarios', 'Para regalos'],
  whatsapp: ['Botón de WhatsApp', 'Para resolver dudas'],
};

/** Reduce las fotos del celular (varios MB) antes de subirlas. */
async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo leer la imagen'))), 'image/jpeg', 0.82),
  );
}

export function InvitationEditor({ invitation, onSaved }: { invitation: Invitation; onSaved: (i: Invitation) => void }) {
  const [draft, setDraft] = useState(invitation);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const c = draft.contenido;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const patch = (p: Partial<Invitation>) => {
    setDraft((d) => ({ ...d, ...p }));
    setDirty(true);
  };
  const set = (p: Partial<InvitationContent> | ((c: InvitationContent) => Partial<InvitationContent>)) => {
    setDraft((d) => ({ ...d, contenido: { ...d.contenido, ...(typeof p === 'function' ? p(d.contenido) : p) } }));
    setDirty(true);
  };
  /** Al llenar una sección por primera vez, su módulo se enciende solo. */
  const setAndEnable = (p: Partial<InvitationContent>, ...modules: ModuleKey[]) =>
    set((cur) => ({ ...p, modulos: { ...cur.modulos, ...Object.fromEntries(modules.map((m) => [m, true])) } }));

  const save = async (publicada = draft.publicada) => {
    setSaving(true);
    try {
      const { invitation: saved } = await adminApi.saveInvitation(draft.eventoId, {
        tipo: draft.tipo,
        slug: draft.slug,
        publicada,
        contenido: draft.contenido,
      });
      setDraft(saved);
      setDirty(false);
      onSaved(saved);
      toast(publicada ? (invitation.publicada ? 'Cambios publicados' : '¡Invitación publicada!') : 'Borrador guardado');
    } catch (err) {
      toastError(err);
    } finally {
      setSaving(false);
    }
  };

  const upload = async (e: ChangeEvent<HTMLInputElement>, done: (ids: string[]) => void, image = true) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    const ids: string[] = [];
    try {
      for (const f of files) {
        const body = image ? await compressImage(f) : f;
        if (body.size > 8 * 1024 * 1024) throw new Error('El archivo supera los 8 MB');
        ids.push((await adminApi.upload(draft.eventoId, body, image ? 'image/jpeg' : 'audio/mpeg')).id);
      }
    } catch (err) {
      toastError(err, 'No se pudo subir el archivo');
    } finally {
      setUploading(false);
      if (ids.length) done(ids);
    }
  };

  const customMusic = c.musica && c.musica !== 'ambiente';

  return (
    <div className="space-y-5 pb-24">
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <Card title="Lo principal" icon={<Palette className="h-5 w-5" />}>
            <div className="space-y-4">
              <Field label="Tipo de evento">
                <select className="input" value={draft.tipo} onChange={(e) => patch({ tipo: e.target.value as EventType })}>
                  {Object.entries(EVENT_TYPES).map(([k, v]) => (
                    <option key={k} value={k}>{v.emoji} {v.nombre}</option>
                  ))}
                </select>
              </Field>
              <DateTimeField value={c.fecha} onChange={(fecha) => setAndEnable({ fecha }, 'cuentaRegresiva', 'detalles')} />
              <Field label="Nombre de los festejados">
                <input className="input" value={c.titulo} maxLength={80} onChange={(e) => set({ titulo: e.target.value })} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Frase de bienvenida">
                  <input className="input" value={c.frase} maxLength={80} onChange={(e) => set({ frase: e.target.value })} />
                </Field>
                <Field label="Encabezado">
                  <input className="input" value={c.encabezado} maxLength={60} onChange={(e) => set({ encabezado: e.target.value })} />
                </Field>
              </div>
              <Field label="Mensaje para los invitados">
                <textarea className="input min-h-24" value={c.mensaje} maxLength={600} onChange={(e) => set({ mensaje: e.target.value })} />
              </Field>
              <Field label="Diseño">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {(Object.entries(THEMES) as [Theme, (typeof THEMES)[Theme]][]).map(([key, t]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => set({ tema: key })}
                      aria-pressed={c.tema === key}
                      className={`rounded-2xl p-2 text-center text-xs font-semibold ring-2 transition ${c.tema === key ? 'ring-gold' : 'ring-transparent hover:ring-ivory/30'}`}
                      style={{ background: t.bg, color: t.ink }}
                    >
                      <span className="mx-auto mb-1 block h-6 w-6 rounded-full" style={{ background: t.accent }} />
                      {t.nombre}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="Enlace de la invitación" hint={invitationUrl(draft.slug)}>
                <input className="input" value={draft.slug} maxLength={60} onChange={(e) => patch({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} />
              </Field>
            </div>
          </Card>

          <Card title="Lugar y vestimenta" icon={<CalendarDays className="h-5 w-5" />}>
            <div className="space-y-4">
              <Field label="Nombre del lugar">
                <input className="input" value={c.lugar.nombre} maxLength={120} placeholder="Salón Las Flores" onChange={(e) => setAndEnable({ lugar: { ...c.lugar, nombre: e.target.value } }, 'detalles', 'mapa')} />
              </Field>
              <Field label="Dirección">
                <input className="input" value={c.lugar.direccion} maxLength={250} placeholder="Colonia, calle, ciudad" onChange={(e) => setAndEnable({ lugar: { ...c.lugar, direccion: e.target.value } }, 'detalles', 'mapa')} />
              </Field>
              <Field label="Enlace exacto del mapa (opcional)" hint="Pega el enlace de «Compartir» de Google Maps o Waze.">
                <input className="input" value={c.lugar.enlaceMapa} placeholder="https://maps.app.goo.gl/…" onChange={(e) => setAndEnable({ lugar: { ...c.lugar, enlaceMapa: e.target.value.trim() } }, 'mapa')} />
              </Field>
              <Field label="Código de vestimenta">
                <input className="input" value={c.vestimenta} maxLength={120} onChange={(e) => set({ vestimenta: e.target.value })} />
              </Field>
            </div>
          </Card>

          <Card title="Itinerario" icon={<ListOrdered className="h-5 w-5" />}>
            <Rows
              items={c.itinerario}
              max={20}
              addLabel="Agregar actividad"
              onAdd={() => setAndEnable({ itinerario: [...c.itinerario, { hora: '', titulo: '', detalle: '' }] }, 'itinerario')}
              onRemove={(i) => set({ itinerario: c.itinerario.filter((_, n) => n !== i) })}
              render={(it, i) => {
                const edit = (p: Partial<typeof it>) => set({ itinerario: c.itinerario.map((x, n) => (n === i ? { ...x, ...p } : x)) });
                return (
                  <div className="grid grid-cols-[6.5rem_1fr] gap-2">
                    <input className="input" placeholder="4:00 pm" aria-label="Hora" value={it.hora} maxLength={20} onChange={(e) => edit({ hora: e.target.value })} />
                    <input className="input" placeholder="Ceremonia" aria-label="Actividad" value={it.titulo} maxLength={80} onChange={(e) => edit({ titulo: e.target.value })} />
                    <input className="input col-span-2" placeholder="Detalle (opcional)" aria-label="Detalle" value={it.detalle} maxLength={160} onChange={(e) => edit({ detalle: e.target.value })} />
                  </div>
                );
              }}
            />
          </Card>

          <Card title="Datos para regalos" icon={<Gift className="h-5 w-5" />}>
            <div className="space-y-4">
              <Field label="Texto">
                <textarea className="input" value={c.regalos.texto} maxLength={300} placeholder="Tu presencia es nuestro mejor regalo…" onChange={(e) => set({ regalos: { ...c.regalos, texto: e.target.value } })} />
              </Field>
              <Rows
                items={c.regalos.cuentas}
                max={5}
                addLabel="Agregar cuenta"
                onAdd={() => setAndEnable({ regalos: { ...c.regalos, cuentas: [...c.regalos.cuentas, { banco: '', tipo: '', numero: '', titular: '' }] } }, 'regalos')}
                onRemove={(i) => set({ regalos: { ...c.regalos, cuentas: c.regalos.cuentas.filter((_, n) => n !== i) } })}
                render={(a, i) => {
                  const edit = (p: Partial<typeof a>) =>
                    set({ regalos: { ...c.regalos, cuentas: c.regalos.cuentas.map((x, n) => (n === i ? { ...x, ...p } : x)) } });
                  return (
                    <div className="grid grid-cols-2 gap-2">
                      <input className="input" placeholder="Banco" aria-label="Banco" value={a.banco} maxLength={60} onChange={(e) => edit({ banco: e.target.value })} />
                      <input className="input" placeholder="Tipo de cuenta" aria-label="Tipo de cuenta" value={a.tipo} maxLength={40} onChange={(e) => edit({ tipo: e.target.value })} />
                      <input className="input" placeholder="Número" aria-label="Número de cuenta" value={a.numero} maxLength={40} onChange={(e) => edit({ numero: e.target.value })} />
                      <input className="input" placeholder="Titular" aria-label="Titular" value={a.titular} maxLength={100} onChange={(e) => edit({ titular: e.target.value })} />
                    </div>
                  );
                }}
              />
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Módulos" icon={<ToggleRight className="h-5 w-5" />}>
            <p className="mb-3 text-sm text-ivory/60">Enciende lo que quieras mostrar. Un módulo sin contenido no aparece.</p>
            <div className="space-y-2">
              {(Object.entries(MODULE_LABELS) as [ModuleKey, [string, string]][]).map(([key, [label, description]]) => (
                <Toggle key={key} checked={c.modulos[key]} onChange={(v) => set({ modulos: { ...c.modulos, [key]: v } })} label={label} description={description} />
              ))}
            </div>
          </Card>

          <Card title="Fotos y video" icon={<ImagePlus className="h-5 w-5" />}>
            <div className="space-y-5">
              <Field label="Foto de portada (opcional)" hint="Sin foto, el diseño «Mariposa marfil» muestra la mariposa animada.">
                <span className="flex items-center gap-3">
                  {c.portada && <Thumb id={c.portada} onRemove={() => set({ portada: '' })} />}
                  <FileButton busy={uploading} accept="image/*" onChange={(e) => upload(e, ([id]) => set({ portada: id }))}>
                    {c.portada ? 'Cambiar foto' : 'Subir foto'}
                  </FileButton>
                </span>
              </Field>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold-200/80">Galería ({c.galeria.length}/20)</p>
                <div className="flex flex-wrap items-center gap-3">
                  {c.galeria.map((id) => (
                    <Thumb key={id} id={id} onRemove={() => set((cur) => ({ galeria: cur.galeria.filter((x) => x !== id) }))} />
                  ))}
                  {c.galeria.length < 20 && (
                    <FileButton
                      busy={uploading}
                      accept="image/*"
                      multiple
                      onChange={(e) =>
                        upload(e, (ids) =>
                          set((cur) => ({ galeria: [...cur.galeria, ...ids].slice(0, 20), modulos: { ...cur.modulos, galeria: true } })),
                        )
                      }
                    >
                      Agregar fotos
                    </FileButton>
                  )}
                </div>
              </div>
              <Field label="Video (YouTube o Vimeo)">
                <input className="input" value={c.videoUrl} placeholder="https://youtu.be/…" onChange={(e) => setAndEnable({ videoUrl: e.target.value.trim() }, 'video')} />
              </Field>
            </div>
          </Card>

          <Card title="Música" icon={<Music className="h-5 w-5" />}>
            <div className="space-y-4">
              <Field label="Música de fondo">
                <select className="input" value={customMusic ? 'propia' : c.musica} onChange={(e) => e.target.value !== 'propia' && set({ musica: e.target.value })}>
                  <option value="ambiente">Canción incluida para {EVENT_TYPES[draft.tipo].nombre}</option>
                  <option value="">Sin música</option>
                  {customMusic && <option value="propia">Mi canción (MP3 subido)</option>}
                </select>
              </Field>
              {c.musica && (
                <audio
                  key={c.musica === 'ambiente' ? draft.tipo : c.musica}
                  src={c.musica === 'ambiente' ? eventMusic(draft.tipo) : fileUrl(c.musica)}
                  controls
                  preload="none"
                  className="w-full [color-scheme:dark]"
                  aria-label="Escuchar la canción"
                />
              )}
              <FileButton busy={uploading} accept="audio/mpeg,.mp3" onChange={(e) => upload(e, ([id]) => setAndEnable({ musica: id }, 'musica'), false)}>
                Subir mi canción (MP3, máx. 8 MB)
              </FileButton>
              <Field label="Playlist de Spotify">
                <input className="input" value={c.spotifyUrl} placeholder="https://open.spotify.com/playlist/…" onChange={(e) => setAndEnable({ spotifyUrl: e.target.value.trim() }, 'playlist')} />
              </Field>
            </div>
          </Card>

          <Card title="WhatsApp" icon={<MessageCircle className="h-5 w-5" />}>
            <div className="space-y-4">
              <Field label="Número con código de país" hint="Ej. 504 9999 9999">
                <input className="input" inputMode="tel" value={c.whatsapp.numero} onChange={(e) => setAndEnable({ whatsapp: { ...c.whatsapp, numero: e.target.value } }, 'whatsapp')} />
              </Field>
              <Field label="Mensaje precargado">
                <input className="input" value={c.whatsapp.mensaje} maxLength={200} placeholder="¡Hola! Tengo una consulta sobre el evento." onChange={(e) => set({ whatsapp: { ...c.whatsapp, mensaje: e.target.value } })} />
              </Field>
            </div>
          </Card>

          <Card title="Confirmación de asistencia" icon={<UserCheck className="h-5 w-5" />}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Máx. de acompañantes">
                <input type="number" min={0} max={20} className="input" value={c.confirmacion.maxAcompanantes} onChange={(e) => set({ confirmacion: { ...c.confirmacion, maxAcompanantes: Math.min(20, Math.max(0, Math.round(Number(e.target.value) || 0))) } })} />
              </Field>
              <Field label="Fecha límite (opcional)">
                <DateInput value={c.confirmacion.fechaLimite} onChange={(fechaLimite) => set({ confirmacion: { ...c.confirmacion, fechaLimite } })} />
              </Field>
            </div>
          </Card>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gold/20 bg-forest/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-end gap-3">
          <span className="mr-auto text-sm text-ivory/60">
            {dirty ? 'Tienes cambios sin guardar' : draft.publicada ? 'Publicada' : 'Borrador: los invitados aún no la ven'}
          </span>
          <a
            href={`/admin/eventos/${draft.eventoId}/vista-previa`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-ivory ring-1 ring-ivory/15 hover:bg-ivory/10"
            title={dirty ? 'La vista previa muestra lo último guardado' : undefined}
          >
            <Eye className="h-4 w-4" /> Vista previa
          </a>
          {draft.publicada ? (
            <>
              <Action disabled={saving} onClick={() => void save(false)}>Ocultar</Action>
              <Action tone="gold" busy={saving} disabled={uploading} icon={<Save className="h-4 w-4" />} onClick={() => void save(true)}>
                Guardar cambios
              </Action>
            </>
          ) : (
            <>
              <Action busy={saving} disabled={uploading} icon={<Save className="h-4 w-4" />} onClick={() => void save(false)}>
                Guardar borrador
              </Action>
              <Action tone="gold" disabled={saving || uploading} onClick={() => void save(true)}>
                Publicar
              </Action>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Rows<T>({ items, render, onAdd, onRemove, addLabel, max }: { items: T[]; render: (item: T, i: number) => ReactNode; onAdd: () => void; onRemove: (i: number) => void; addLabel: string; max: number }) {
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} className="flex items-start gap-2 rounded-2xl bg-forest-900/40 p-3 ring-1 ring-ivory/10">
          <div className="flex-1">{render(item, i)}</div>
          <button type="button" onClick={() => onRemove(i)} className="p-2 text-rose-300 hover:text-rose-200" aria-label="Quitar">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
      {items.length < max && (
        <Action small icon={<Plus className="h-4 w-4" />} onClick={onAdd}>{addLabel}</Action>
      )}
    </div>
  );
}

function Thumb({ id, onRemove }: { id: string; onRemove: () => void }) {
  return (
    <span className="relative inline-block">
      <img src={fileUrl(id)} alt="" className="h-20 w-20 rounded-xl object-cover ring-1 ring-ivory/20" />
      <button type="button" onClick={onRemove} className="absolute -right-2 -top-2 rounded-full bg-wine p-1 text-ivory" aria-label="Quitar foto">
        <Trash2 className="h-3 w-3" />
      </button>
    </span>
  );
}

function FileButton({ busy, children, ...input }: { busy: boolean; children: ReactNode; accept: string; multiple?: boolean; onChange: (e: ChangeEvent<HTMLInputElement>) => void }) {
  return (
    <label className={`inline-flex cursor-pointer items-center gap-2 rounded-full bg-ivory/5 px-4 py-2 text-xs font-semibold text-ivory ring-1 ring-ivory/15 hover:bg-ivory/10 ${busy ? 'pointer-events-none opacity-50' : ''}`}>
      {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
      {children}
      <input type="file" className="sr-only" disabled={busy} {...input} />
    </label>
  );
}
