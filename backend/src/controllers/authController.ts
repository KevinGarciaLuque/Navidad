import type { Request, Response } from 'express';
import * as auth from '../services/authService.js';

export async function login(req: Request, res: Response) {
  const { correo, password } = req.body as { correo: string; password: string };
  res.json(await auth.login(correo, password, req.ip));
}

export function me(req: Request, res: Response) {
  res.json({ user: req.user });
}
