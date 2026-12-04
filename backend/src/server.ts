import http from 'node:http';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { ensureInitialAdmin } from './db/bootstrap.js';
import { pool } from './db/pool.js';
import { closeSocket, initSocket } from './realtime/socket.js';

const server = http.createServer(createApp());
initSocket(server);

await ensureInitialAdmin().catch((err) => console.error('No se pudo crear el administrador inicial:', err.message));

server.listen(env.PORT, () => {
  console.log(`❤  Conectar desde el Corazón — API escuchando en el puerto ${env.PORT} (${env.NODE_ENV})`);
});

async function shutdown(signal: string) {
  console.log(`${signal} recibido, cerrando…`);
  await closeSocket();
  server.close();
  await pool.end();
  process.exit(0);
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
