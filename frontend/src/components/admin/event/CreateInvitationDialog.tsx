import { X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { adminApi } from '../../../lib/adminApi';
import { EVENT_TYPES, type EventType } from '../../../lib/invitation';
import { toast, toastError } from '../../../lib/toast';
import { Action, Field } from '../ui';

export function CreateInvitationDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [tipo, setTipo] = useState<EventType>('boda');
  const [titulo, setTitulo] = useState('');
  const [fecha, setFecha] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return toastError(new Error('Escribe el nombre de los festejados'));
    setBusy(true);
    try {
      const { eventId } = await adminApi.createInvitation({ tipo, titulo: titulo.trim(), fecha });
      toast('Invitación creada. Ahora personalízala.');
      navigate(`/admin/eventos/${eventId}`);
    } catch (err) {
      toastError(err);
      setBusy(false);
    }
  };

  return (
    <motion.div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        initial={{ y: 30, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        className="glass max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-3xl p-6 sm:p-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="inv-titulo"
      >
        <div className="mb-6 flex items-center justify-between">
          <h2 id="inv-titulo" className="font-display text-3xl">¿Qué vamos a celebrar?</h2>
          <button type="button" onClick={onClose} className="text-ivory/60 hover:text-ivory" aria-label="Cerrar">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(Object.entries(EVENT_TYPES) as [EventType, (typeof EVENT_TYPES)[EventType]][]).map(([key, t]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTipo(key)}
              aria-pressed={tipo === key}
              className={`rounded-2xl px-2 py-3 text-sm font-semibold ring-1 transition ${tipo === key ? 'bg-gold text-forest ring-gold' : 'bg-forest-900/40 text-ivory ring-ivory/10 hover:ring-gold/40'}`}
            >
              <span className="mb-1 block text-2xl">{t.emoji}</span>
              {t.nombre}
            </button>
          ))}
        </div>
        <div className="mt-5 space-y-4">
          <Field label="Nombre de los festejados">
            <input className="input" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder={EVENT_TYPES[tipo].ejemplo} maxLength={80} required />
          </Field>
          <Field label="Fecha y hora" hint="Puedes agregarla después.">
            <input type="datetime-local" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </Field>
        </div>
        <div className="mt-7 flex justify-end gap-3">
          <Action onClick={onClose}>Cancelar</Action>
          <Action tone="gold" type="submit" busy={busy}>Crear invitación</Action>
        </div>
      </motion.form>
    </motion.div>
  );
}
