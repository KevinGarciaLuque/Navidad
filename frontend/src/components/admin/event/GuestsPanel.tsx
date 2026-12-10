import { Check, Download, RefreshCw, Trash2, UserCheck, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { adminApi, downloadBlob, type GuestList } from '../../../lib/adminApi';
import { toastError } from '../../../lib/toast';
import { Action, Card, ConfirmAction, Stat } from '../ui';

/** Celda CSV segura: evita que Excel interprete fórmulas escritas por un invitado. */
const cell = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export function GuestsPanel({ eventId }: { eventId: number }) {
  const [data, setData] = useState<GuestList | null>(null);

  const load = useCallback(() => adminApi.guests(eventId).then(setData).catch((e) => toastError(e)), [eventId]);
  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 20000);
    return () => clearInterval(t);
  }, [load]);

  const exportCsv = () => {
    const rows = [
      ['Nombre', 'Asiste', 'Acompañantes', 'Nota'],
      ...data!.guests.map((g) => [g.nombre, g.asistira ? 'Sí' : 'No', g.acompanantes, g.nota]),
    ];
    downloadBlob(new Blob(['﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv' }), 'invitados.csv');
  };

  if (!data) return <div className="glass h-60 animate-pulse rounded-3xl" />;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Personas que van" value={data.resumen.personas} tone="gold" />
        <Stat label="Confirmaciones" value={data.resumen.confirmados} tone="green" />
        <Stat label="No asisten" value={data.resumen.noAsisten} tone="wine" />
      </div>
      <Card
        title="Lista de invitados"
        icon={<UserCheck className="h-5 w-5" />}
        actions={
          <>
            <Action small icon={<RefreshCw className="h-4 w-4" />} onClick={() => void load()}>Actualizar</Action>
            <Action small icon={<Download className="h-4 w-4" />} disabled={!data.guests.length} onClick={exportCsv}>Excel (CSV)</Action>
          </>
        }
      >
        {!data.guests.length ? (
          <p className="py-8 text-center text-ivory/60">Aún nadie ha confirmado.</p>
        ) : (
          <ul className="divide-y divide-ivory/10">
            {data.guests.map((g) => (
              <li key={g.id} className="flex items-center gap-3 py-3">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${g.asistira ? 'bg-emerald-500/20 text-emerald-200' : 'bg-rose-500/20 text-rose-200'}`}>
                  {g.asistira ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {g.nombre}
                    {g.acompanantes > 0 && <span className="ml-2 text-sm font-normal text-gold-200">+{g.acompanantes}</span>}
                  </span>
                  {g.nota && <span className="block text-sm text-ivory/60">{g.nota}</span>}
                </span>
                <ConfirmAction
                  small
                  tone="danger"
                  confirmText="¿Quitar?"
                  aria-label={`Quitar a ${g.nombre}`}
                  onConfirm={() => void adminApi.removeGuest(eventId, g.id).then(load, toastError)}
                >
                  <Trash2 className="h-4 w-4" />
                </ConfirmAction>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
