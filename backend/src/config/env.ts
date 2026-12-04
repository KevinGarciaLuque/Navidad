import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL es obligatoria'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET debe tener al menos 16 caracteres'),
  JWT_EXPIRES_IN: z.string().default('12h'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  ADMIN_NAME: z.string().default('Administrador TIC'),
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Configuración inválida:', parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
  process.exit(1);
}

export const env = parsed.data;

// En producción, rechaza los valores de ejemplo: un secreto débil permitiría falsificar sesiones.
if (env.NODE_ENV === 'production') {
  const problems: string[] = [];
  if (env.JWT_SECRET.length < 32 || /cambia/i.test(env.JWT_SECRET)) problems.push('JWT_SECRET debe ser aleatorio y de al menos 32 caracteres');
  if (/localhost/.test(env.CORS_ORIGINS)) problems.push('CORS_ORIGINS debe contener la URL pública del frontend (Vercel)');
  if (problems.length) {
    console.error(`Configuración de producción inválida:\n  - ${problems.join('\n  - ')}`);
    process.exit(1);
  }
}

export const isProd = env.NODE_ENV === 'production';
export const corsOrigins = env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
