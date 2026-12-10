import type { InputHTMLAttributes } from 'react';

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

const select = 'input w-auto cursor-pointer !px-3 [color-scheme:dark] disabled:cursor-not-allowed disabled:opacity-45';

type DateInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'type'> & { onChange: (value: string) => void };

/** Campo de fecha que abre el calendario al tocar cualquier parte. Usarlo en lugar de <input type="date">. */
export function DateInput({ className = '', onChange, ...props }: DateInputProps) {
  return (
    <input
      {...props}
      type="date"
      className={`input ${className}`}
      onChange={(e) => onChange(e.target.value)}
      onClick={(e) => {
        try {
          e.currentTarget.showPicker();
        } catch {
          /* navegador sin soporte: queda el icono */
        }
      }}
    />
  );
}

/**
 * Fecha con calendario y hora en formato de 12 horas (a. m. / p. m.).
 * El campo nativo `datetime-local` usa el formato del equipo y no siempre permite elegirlo.
 * `value` y `onChange` usan «AAAA-MM-DDTHH:mm» (24 horas), o '' si no hay fecha.
 */
export function DateTimeField({ value, onChange, hint }: { value: string; onChange: (value: string) => void; hint?: string }) {
  const [date = '', time = ''] = value.split('T');
  const [h = '12', minute = '00'] = (time || '12:00').split(':');
  const hour24 = Number(h);
  const hour12 = hour24 % 12 || 12;
  const period = hour24 < 12 ? 'AM' : 'PM';
  // Conserva minutos que no sean múltiplos de 5 (fechas guardadas antes).
  const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort();

  const setTime = (nextHour: number, nextMinute: string, nextPeriod: string) => {
    const hh = (nextHour % 12) + (nextPeriod === 'PM' ? 12 : 0);
    onChange(`${date}T${String(hh).padStart(2, '0')}:${nextMinute}`);
  };

  return (
    <fieldset>
      <legend className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.18em] text-gold-200/80">Fecha y hora</legend>
      <div className="flex flex-wrap gap-2">
        <DateInput
          aria-label="Fecha"
          className="min-w-44 flex-1"
          value={date}
          onChange={(next) => onChange(next ? `${next}T${h}:${minute}` : '')}
        />
        <div className="flex items-center gap-1.5">
          <select className={select} aria-label="Hora" disabled={!date} value={hour12} onChange={(e) => setTime(Number(e.target.value), minute, period)}>
            {HOURS.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <span className="text-ivory/60" aria-hidden>:</span>
          <select className={select} aria-label="Minutos" disabled={!date} value={minute} onChange={(e) => setTime(hour12, e.target.value, period)}>
            {minutes.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <select className={select} aria-label="a. m. o p. m." disabled={!date} value={period} onChange={(e) => setTime(hour12, minute, e.target.value)}>
            <option value="AM">AM</option>
            <option value="PM">PM</option>
          </select>
        </div>
      </div>
      {hint && <p className="mt-1.5 text-xs text-ivory/50">{hint}</p>}
    </fieldset>
  );
}
