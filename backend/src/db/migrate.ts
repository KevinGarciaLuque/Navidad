import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { authOptions } from './options.js';

const MIGRATIONS_DIR = fileURLToPath(new URL('../../database/migrations', import.meta.url));

/** Crea la base de datos si no existe y aplica las migraciones pendientes en orden. */
export async function runMigrations(databaseUrl: string, log = console.log): Promise<string[]> {
  const url = new URL(databaseUrl);
  const dbName = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!/^[A-Za-z0-9_]+$/.test(dbName)) throw new Error(`Nombre de base de datos inválido: ${dbName}`);

  const conn = await mysql.createConnection({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    multipleStatements: true,
    charset: 'UTF8MB4_UNICODE_CI',
    ...authOptions(databaseUrl),
  });
  const applied: string[] = [];
  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${dbName}\``);
    await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      nombre VARCHAR(190) PRIMARY KEY,
      aplicada_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
    const [rows] = await conn.query<mysql.RowDataPacket[]>('SELECT nombre FROM schema_migrations');
    const done = new Set(rows.map((r) => r.nombre as string));
    const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
    for (const file of files) {
      if (done.has(file)) continue;
      await conn.query(fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'));
      await conn.query('INSERT INTO schema_migrations (nombre) VALUES (?)', [file]);
      applied.push(file);
      log(`  ✓ migración aplicada: ${file}`);
    }
    if (!applied.length) log('  Base de datos al día, sin migraciones pendientes.');
  } finally {
    await conn.end();
  }
  return applied;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await import('dotenv/config');
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL no está definida');
    process.exit(1);
  }
  runMigrations(url)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Error en migraciones:', err.message);
      process.exit(1);
    });
}
