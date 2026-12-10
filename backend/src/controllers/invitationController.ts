import type { Request, Response } from 'express';
import * as clients from '../services/clientService.js';
import * as files from '../services/fileService.js';
import * as invitations from '../services/invitationService.js';

const id = (req: Request) => Number(req.params.id);
const uid = (req: Request) => req.user!.id;

// ── Público

export async function view(req: Request, res: Response) {
  res.json(await invitations.getPublicInvitation(String(req.params.slug)));
}

export async function rsvp(req: Request, res: Response) {
  res.status(201).json(await invitations.confirmAttendance(String(req.params.slug), req.body));
}

/** Sirve fotos y música. Admite "Range", que Safari exige para reproducir audio. */
export async function file(req: Request, res: Response) {
  const { mime, data } = await files.getFile(String(req.params.fileId));
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); // el sitio vive en otro dominio
  res.setHeader('Accept-Ranges', 'bytes');

  const range = req.range(data.length);
  if (Array.isArray(range) && range.type === 'bytes') {
    const { start, end } = range[0];
    res.status(206).setHeader('Content-Range', `bytes ${start}-${end}/${data.length}`);
    res.end(data.subarray(start, end + 1));
    return;
  }
  res.end(data);
}

// ── Administración

export async function create(req: Request, res: Response) {
  res.status(201).json(await invitations.createInvitation(req.body, uid(req), req.tenant!.clienteId));
}

export async function get(req: Request, res: Response) {
  res.json({ invitation: await invitations.getInvitation(id(req)) });
}

export async function save(req: Request, res: Response) {
  res.json({ invitation: await invitations.saveInvitation(id(req), req.body, uid(req)) });
}

export async function upload(req: Request, res: Response) {
  res.status(201).json(await files.saveFile(id(req), req.body));
}

export async function guests(req: Request, res: Response) {
  res.json(await invitations.listGuests(id(req)));
}

export async function removeGuest(req: Request, res: Response) {
  res.json(await invitations.removeGuest(id(req), Number(req.params.guestId), uid(req)));
}

// ── Clientes (solo el dueño de la plataforma)

export async function listClients(_req: Request, res: Response) {
  res.json({ clients: await clients.listClients() });
}

export async function createClient(req: Request, res: Response) {
  res.status(201).json(await clients.createClient(req.body, uid(req)));
}

export async function updateClient(req: Request, res: Response) {
  res.json(await clients.updateClient(id(req), req.body, uid(req)));
}
