import type { Request, Response } from 'express';
import * as rentals from '../services/rentalService.js';

const id = (req: Request) => Number(req.params.id);
const uid = (req: Request) => req.user!.id;

// ── Público

export async function catalog(_req: Request, res: Response) {
  res.json(await rentals.publicCatalog());
}

export async function reserve(req: Request, res: Response) {
  const r = await rentals.createReservation(req.body);
  res.status(201).json({ reservation: r });
}

export async function photo(req: Request, res: Response) {
  const { mime, data } = await rentals.getPhoto(String(req.params.photoId));
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); // el sitio vive en otro dominio
  res.end(data);
}

// ── Administración (solo el dueño de la plataforma)

export async function adminCatalog(_req: Request, res: Response) {
  res.json({ productos: await rentals.listProducts(), whatsapp: await rentals.getWhatsapp() });
}

export async function createProduct(req: Request, res: Response) {
  res.status(201).json(await rentals.createProduct(req.body, uid(req)));
}

export async function updateProduct(req: Request, res: Response) {
  res.json(await rentals.updateProduct(id(req), req.body, uid(req)));
}

export async function deleteProduct(req: Request, res: Response) {
  res.json(await rentals.deleteProduct(id(req), uid(req)));
}

export async function uploadPhoto(req: Request, res: Response) {
  res.status(201).json(await rentals.savePhoto(req.body));
}

export async function saveSettings(req: Request, res: Response) {
  res.json(await rentals.saveWhatsapp(req.body.whatsapp));
}

export async function reservations(_req: Request, res: Response) {
  res.json({ reservations: await rentals.listReservations() });
}

export async function updateReservation(req: Request, res: Response) {
  res.json(await rentals.setReservationState(id(req), req.body.estado, uid(req)));
}

export async function deleteReservation(req: Request, res: Response) {
  res.json(await rentals.deleteReservation(id(req), uid(req)));
}
