import { History, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../../lib/adminApi';
import { toastError } from '../../../lib/toast';
import type { AuditEntry } from '../../../lib/types';
import { Action, Card } from '../ui';

const LABELS: Record<string, string> = {
  evento_creado: 'Evento creado',
  evento_editado: 'Datos del evento editados',
  capacidad_modificada: 'Capacidad modificada',
  configuracion_editada: 'Configuración editada',
  evento_open: 'Recepción abierta',
  evento_close: 'Recepción cerrada',
  evento_pause: 'Recepción en pausa',
  evento_resume: 'Recepción reanudada',
  evento_finish: 'Evento finalizado',
  mensaje_aprobado: 'Mensaje aprobado',
  mensaje_rechazado: 'Mensaje rechazado',
  mensaje_eliminado: 'Mensaje eliminado',
  celebracion_reproducida: 'Celebración reproducida',
  celebracion_reiniciada: 'Celebración reiniciada',
};

const FIELD: Record<string, string> = {
  anterior: 'antes',
  nueva: 'ahora',
  reubicados: 'reubicados',
  de: 'de',
  a: 'a',
  capacidad: 'capacidad',
  codigo: 'código',
  nombre: 'nombre',
  moderacion: 'moderación',
  mensajeId: 'mensaje',
};

function describe(detalles: AuditEntry['detalles']): string {
  if (!detalles) return '';
  const d = typeof detalles === 'string' ? safe(detalles) : detalles;
  if (!d || typeof d !== 'object') return String(detalles);
  return Object.entries(d)
    .map(([k, v]) => `${FIELD[k] ?? k}: ${typeof v === 'boolean' ? (v ? 'sí' : 'no') : Array.isArray(v) ? v.join(', ') : String(v)}`)
    .join(' · ');
}

function safe(s: string) {
  try {
    return JSON.parse(s) as Record<string, unknown>;
  } catch {
    return s;
  }
}

export function LogPanel({ eventId, version }: { eventId: number; version: number }) {
  const [logs, setLogs] = useState<AuditEntry[] | null>(null);
  const load = useCallback(() => {
    adminApi.logs(eventId).then((r) => setLogs(r.logs), (e) => toastError(e));
  }, [eventId]);
  useEffect(load, [load, version]);

  return (
    <Card
      title="Historial de acciones"
      icon={<History className="h-5 w-5" />}
      actions={
        <Action small icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={load}>
          Actualizar
        </Action>
      }
    >
      {!logs ? (
        <div className="h-40 animate-pulse rounded-2xl bg-ivory/5" />
      ) : logs.length === 0 ? (
        <p className="py-8 text-center text-ivory/55">Sin acciones registradas todavía.</p>
      ) : (
        <ol className="relative space-y-1 border-l border-gold/20 pl-5">
          {logs.map((l) => (
            <li key={l.id} className="relative py-2">
              <span className="absolute -left-[25px] top-3.5 h-2.5 w-2.5 rounded-full bg-gold/70 ring-4 ring-forest" />
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <strong className="text-sm text-ivory">{LABELS[l.accion] ?? l.accion}</strong>
                <span className="text-xs text-ivory/45">
                  {new Date(l.fecha).toLocaleString('es', { dateStyle: 'short', timeStyle: 'medium' })}
                  {l.usuario ? ` · ${l.usuario}` : ''}
                </span>
              </div>
              {l.detalles && <p className="mt-0.5 break-words text-xs text-ivory/60">{describe(l.detalles)}</p>}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
