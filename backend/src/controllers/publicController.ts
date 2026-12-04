import type { Request, Response } from 'express';
import * as events from '../services/eventService.js';
import * as messages from '../services/messageService.js';

export async function getEventByCode(req: Request, res: Response) {
  const id = await events.getEventIdByCode(String(req.params.codigo).toUpperCase());
  res.json(await events.getPublicState(id));
}

export async function current(_req: Request, res: Response) {
  res.json({ event: await events.getCurrentEvent() });
}

export async function submit(req: Request, res: Response) {
  const result = await messages.submitMessage(String(req.params.codigo).toUpperCase(), req.body);
  // 201 solo tras el COMMIT; 200 si era un reintento del mismo envío.
  res.status(result.duplicate ? 200 : 201).json(result);
}
