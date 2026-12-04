import 'dotenv/config';
import { runMigrations } from '../src/db/migrate.js';

export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('Define TEST_DATABASE_URL en .env para ejecutar las pruebas');
  if (url === process.env.DATABASE_URL) throw new Error('TEST_DATABASE_URL debe ser distinta de DATABASE_URL');
  await runMigrations(url, () => undefined);
}
