import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { RowDataPacket } from 'mysql2';
import { env } from '../config/env.js';
import { pool } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import { audit } from './auditService.js';
import { resolveTenant } from './tenantService.js';

export interface AuthUser {
  id: number;
  nombre: string;
  correo: string;
  rol: Role;
}

export type Role = 'admin' | 'moderador' | 'cliente';

interface UserRow extends RowDataPacket {
  id: number;
  nombre: string;
  correo: string;
  password_hash: string;
  rol: Role;
  cliente_id: number | null;
  estado: 'activo' | 'inactivo';
}

// Hash ficticio para igualar el tiempo de respuesta cuando el correo no existe.
const DUMMY_HASH = bcrypt.hashSync('no-existe-este-usuario', 10);

export async function login(correo: string, password: string, ip?: string) {
  const [rows] = await pool.execute<UserRow[]>('SELECT * FROM usuarios WHERE correo = ? LIMIT 1', [correo.toLowerCase()]);
  const user = rows[0];
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !ok || user.estado !== 'activo') {
    await audit(user?.id ?? null, null, 'login_fallido', { correo, ip });
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos');
  }
  // Rechaza desde el inicio a un cliente suspendido o vencido.
  const { clienteId } = await resolveTenant(user.id);
  const authUser: AuthUser = { id: user.id, nombre: user.nombre, correo: user.correo, rol: user.rol };
  const token = signToken(authUser);
  await audit(user.id, null, 'login', { ip });
  return { token, user: { ...authUser, clienteId } };
}

export function signToken(user: AuthUser): string {
  return jwt.sign({ nombre: user.nombre, correo: user.correo, rol: user.rol }, env.JWT_SECRET, {
    subject: String(user.id),
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: 'conectar-corazon',
  });
}

export function verifyToken(token: string): AuthUser {
  try {
    const p = jwt.verify(token, env.JWT_SECRET, { issuer: 'conectar-corazon' }) as jwt.JwtPayload;
    return { id: Number(p.sub), nombre: p.nombre, correo: p.correo, rol: p.rol };
  } catch {
    throw new AppError(401, 'INVALID_TOKEN', 'Sesión inválida o expirada');
  }
}

export async function createUser(nombre: string, correo: string, password: string, rol: Role = 'admin') {
  const hash = await bcrypt.hash(password, 12);
  const [res] = await pool.execute<import('mysql2').ResultSetHeader>(
    'INSERT INTO usuarios (nombre, correo, password_hash, rol) VALUES (?, ?, ?, ?)',
    [nombre, correo.toLowerCase(), hash, rol],
  );
  return res.insertId;
}
