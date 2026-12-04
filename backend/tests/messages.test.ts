import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { attachIo } from '../src/realtime/notifier.js';
import { changeCapacity, getPublicState } from '../src/services/eventService.js';
import { approveMessage, listMessages, rejectMessage, removeMessage } from '../src/services/messageService.js';
import { eventRow, newEvent, positions, recordEmits, submit } from './helpers.js';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
let rec: ReturnType<typeof recordEmits>;

beforeEach(() => {
  rec = recordEmits();
});
afterAll(async () => {
  attachIo(null);
  await pool.end();
});

describe('Envío simultáneo y asignación de posiciones', () => {
  it('60 envíos simultáneos con capacidad 50: exactamente 50 colocados, posiciones únicas, una sola celebración', async () => {
    const ev = await newEvent(50);
    const results = await Promise.allSettled(range(60).map((i) => submit(ev.codigo, i)));
    const ok = results.filter((r) => r.status === 'fulfilled');
    const fail = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];

    expect(ok).toHaveLength(50);
    expect(fail).toHaveLength(10);
    fail.forEach((f) => expect(f.reason.code).toBe('EVENT_FULL'));
    expect(await positions(ev.id)).toEqual(range(50));
    expect((await eventRow(ev.id)).estado).toBe('completado');
    expect(rec.count('celebration:start')).toBe(1);
    expect(rec.count('heart:completed')).toBe(1);
    expect(rec.count('message:approved')).toBe(50);
  });

  it.each([10, 17, 25, 47, 100])('llena un corazón de %i espacios sin duplicar posiciones', async (cap) => {
    const ev = await newEvent(cap);
    await Promise.all(range(cap).map((i) => submit(ev.codigo, i)));
    expect(await positions(ev.id)).toEqual(range(cap));
    expect(rec.count('celebration:start')).toBe(1);
  });

  it('un reintento con el mismo identificador de envío no duplica el mensaje', async () => {
    const ev = await newEvent(10);
    const id = crypto.randomUUID();
    const [a, b, c] = await Promise.all([submit(ev.codigo, 1, id), submit(ev.codigo, 1, id), submit(ev.codigo, 1, id)]);
    expect(new Set([a.message.id, b.message.id, c.message.id]).size).toBe(1);
    expect([a, b, c].filter((r) => r.duplicate)).toHaveLength(2);
    expect(await positions(ev.id)).toEqual([0]);
    expect(rec.count('message:approved')).toBe(1);
  });

  it('rechaza envíos si el evento está en pausa, cerrado o en borrador', async () => {
    const ev = await newEvent(10, { abrir: false });
    await expect(submit(ev.codigo, 1)).rejects.toMatchObject({ code: 'EVENT_NOT_OPEN' });
    await pool.execute("UPDATE eventos SET estado = 'pausado' WHERE id = ?", [ev.id]);
    await expect(submit(ev.codigo, 1)).rejects.toMatchObject({ code: 'EVENT_PAUSED' });
    await pool.execute("UPDATE eventos SET estado = 'cerrado' WHERE id = ?", [ev.id]);
    await expect(submit(ev.codigo, 1)).rejects.toMatchObject({ code: 'EVENT_CLOSED' });
  });
});

describe('Cambio de capacidad durante el evento', () => {
  it('50 → 47 con 47 participantes: conserva los mensajes y lanza la celebración una vez', async () => {
    const ev = await newEvent(50);
    await Promise.all(range(47).map((i) => submit(ev.codigo, i)));
    const before = (await getPublicState(ev.id)).messages.map((m) => m.id).sort();
    expect(rec.count('celebration:start')).toBe(0);

    const r = await changeCapacity(ev.id, 47, ev.userId);
    expect(r.moves).toEqual([]);
    expect(r.celebrate).toBe(true);
    const after = (await getPublicState(ev.id)).messages.map((m) => m.id).sort();
    expect(after).toEqual(before);
    expect(await positions(ev.id)).toEqual(range(47));
    expect((await eventRow(ev.id)).estado).toBe('completado');
    expect(rec.count('celebration:start')).toBe(1);
    expect(rec.count('event:capacity-updated')).toBe(1);

    // Volver a aplicar la misma capacidad no repite la celebración.
    await changeCapacity(ev.id, 47, ev.userId);
    expect(rec.count('celebration:start')).toBe(1);
  });

  it('reubica en huecos libres los Post-it que quedan fuera del nuevo rango', async () => {
    const ev = await newEvent(50);
    const sent = [];
    for (const i of range(49)) sent.push(await submit(ev.codigo, i));
    // Se retiran los mensajes de las posiciones 2, 5 y 8: quedan 46 aprobados con huecos.
    for (const p of [2, 5, 8]) await removeMessage(sent[p].message.id, ev.userId);

    const r = await changeCapacity(ev.id, 47, ev.userId);
    expect(r.moves.map((m) => [m.from, m.to])).toEqual([
      [47, 2],
      [48, 5],
    ]);
    const pos = await positions(ev.id);
    expect(pos).toHaveLength(46);
    expect(new Set(pos).size).toBe(46);
    expect(Math.max(...pos)).toBeLessThan(47);
    expect(r.celebrate).toBe(false);

    await submit(ev.codigo, 100); // ocupa el último hueco (8)
    expect(await positions(ev.id)).toEqual(range(47));
    expect(rec.count('celebration:start')).toBe(1);
  });

  it('no permite una capacidad menor que los mensajes aprobados', async () => {
    const ev = await newEvent(20);
    await Promise.all(range(12).map((i) => submit(ev.codigo, i)));
    await expect(changeCapacity(ev.id, 11, ev.userId)).rejects.toMatchObject({ code: 'CAPACITY_BELOW_APPROVED' });
    expect((await eventRow(ev.id)).capacidad).toBe(20);
  });

  it('30 → 50 tras completar: reabre el evento y celebra de nuevo solo al llenar los 50', async () => {
    const ev = await newEvent(30);
    await Promise.all(range(30).map((i) => submit(ev.codigo, i)));
    expect(rec.count('celebration:start')).toBe(1);
    await expect(submit(ev.codigo, 99)).rejects.toMatchObject({ code: 'EVENT_FULL' });

    await changeCapacity(ev.id, 50, ev.userId);
    expect((await eventRow(ev.id)).estado).toBe('activo');
    await Promise.all(range(20).map((i) => submit(ev.codigo, 30 + i)));
    expect(await positions(ev.id)).toEqual(range(50));
    expect(rec.count('celebration:start')).toBe(2);
  });

  it('retirar y volver a llenar con la misma capacidad no repite la celebración', async () => {
    const ev = await newEvent(10);
    const sent = await Promise.all(range(10).map((i) => submit(ev.codigo, i)));
    expect(rec.count('celebration:start')).toBe(1);
    await removeMessage(sent[3].message.id, ev.userId);
    expect((await eventRow(ev.id)).estado).toBe('activo');
    await submit(ev.codigo, 50);
    expect((await eventRow(ev.id)).estado).toBe('completado');
    expect(rec.count('celebration:start')).toBe(1);
  });
});

describe('Moderación previa', () => {
  it('los mensajes quedan pendientes, sin posición y sin llegar a la pantalla', async () => {
    const ev = await newEvent(3, { moderacion: true });
    const r = await submit(ev.codigo, 1);
    expect(r.estado).toBe('pendiente');
    expect(r.message.posicion).toBeNull();
    expect(rec.count('message:approved')).toBe(0);
    expect(rec.count('message:received')).toBe(1);
    expect((await getPublicState(ev.id)).messages).toHaveLength(0);
  });

  it('aprobar asigna posición; rechazar lo excluye; aprobaciones simultáneas celebran una vez', async () => {
    const ev = await newEvent(3, { moderacion: true });
    const msgs = await Promise.all([1, 2, 3].map((i) => submit(ev.codigo, i)));
    // Capacidad alcanzada por pendientes: no se aceptan más envíos.
    await expect(submit(ev.codigo, 4)).rejects.toMatchObject({ code: 'EVENT_FULL' });

    await rejectMessage(msgs[2].message.id, ev.userId);
    const extra = await submit(ev.codigo, 5);
    await Promise.all([msgs[0], msgs[1], extra].map((m) => approveMessage(m.message.id, ev.userId)));

    expect(await positions(ev.id)).toEqual([0, 1, 2]);
    expect(rec.count('celebration:start')).toBe(1);
    await expect(approveMessage(msgs[2].message.id, ev.userId)).rejects.toMatchObject({ code: 'EVENT_FULL' });
    const all = await listMessages(ev.id);
    expect(all.find((m) => m.id === msgs[2].message.id)?.estado).toBe('rechazado');
  });

  it('eliminar conserva el registro en la base de datos y libera el espacio', async () => {
    const ev = await newEvent(5);
    const r = await submit(ev.codigo, 1);
    await removeMessage(r.message.id, ev.userId);
    const all = await listMessages(ev.id);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ estado: 'eliminado', posicion: null });
    expect(rec.count('message:removed')).toBe(1);
    expect(await positions(ev.id)).toEqual([]);
  });
});
