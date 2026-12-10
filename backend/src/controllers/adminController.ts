import type { Request, Response } from 'express';
import { listAudit } from '../services/auditService.js';
import * as events from '../services/eventService.js';
import * as messages from '../services/messageService.js';
import { emitPublic } from '../realtime/notifier.js';
import { getPresence } from '../realtime/socket.js';

const id = (req: Request) => Number(req.params.id);
const uid = (req: Request) => req.user!.id;

export async function list(req: Request, res: Response) {
  res.json({ events: await events.listEvents(req.tenant!.clienteId) });
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await events.createEvent(req.body, uid(req), req.tenant!.clienteId));
}

export async function detail(req: Request, res: Response) {
  const data = await events.getEventDetail(id(req));
  res.json({ ...data, presence: await getPresence(id(req)) });
}

export async function update(req: Request, res: Response) {
  res.json(await events.updateEvent(id(req), req.body, uid(req)));
}

export async function capacity(req: Request, res: Response) {
  const r = await events.changeCapacity(id(req), req.body.capacidad, uid(req));
  res.json({ anterior: r.anterior, reubicados: r.moves, celebracion: r.celebrate, state: r.state });
}

export async function config(req: Request, res: Response) {
  res.json(await events.updateConfig(id(req), req.body, uid(req)));
}

export async function status(req: Request, res: Response) {
  res.json(await events.changeStatus(id(req), req.body.action, uid(req)));
}

export async function replay(req: Request, res: Response) {
  res.json(await events.replayCelebration(id(req), uid(req)));
}

export async function reset(req: Request, res: Response) {
  res.json(await events.resetCelebration(id(req), uid(req)));
}

export async function listMessages(req: Request, res: Response) {
  const { estado } = req.query as { estado?: 'pendiente' | 'aprobado' | 'rechazado' | 'eliminado' };
  res.json({ messages: await messages.listMessages(id(req), estado) });
}

export async function approve(req: Request, res: Response) {
  res.json({ message: await messages.approveMessage(id(req), uid(req)) });
}

export async function reject(req: Request, res: Response) {
  res.json({ message: await messages.rejectMessage(id(req), uid(req)) });
}

export async function remove(req: Request, res: Response) {
  res.json({ message: await messages.removeMessage(id(req), uid(req)) });
}

export async function exportCsv(req: Request, res: Response) {
  const { filename, content } = await events.exportMessagesCsv(id(req));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(content);
}

export async function logs(req: Request, res: Response) {
  res.json({ logs: await listAudit(id(req)) });
}

/** Reproduce un sonido de prueba en las pantallas del auditorio conectadas. */
export async function soundTest(req: Request, res: Response) {
  await events.getEventRow(id(req));
  emitPublic(id(req), 'sound:test', { sonido: req.body.sonido });
  res.json({ ok: true, pantallas: (await getPresence(id(req))).pantallas });
}

export async function state(req: Request, res: Response) {
  res.json(await events.getPublicState(id(req)));
}
