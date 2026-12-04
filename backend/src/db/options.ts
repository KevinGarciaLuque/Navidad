const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

/**
 * Opciones de autenticación/TLS para MySQL 8+.
 *
 * MySQL usa caching_sha2_password: sin TLS, la primera conexión necesita la clave RSA del
 * servidor. Pedirla es seguro solo cuando no hay una red pública de por medio:
 *  · localhost (desarrollo)
 *  · la red privada de Railway (*.railway.internal), cifrada entre servicios.
 * Para conectarse por Internet (p. ej. el proxy público de Railway) usa DB_SSL=true.
 * DB_ALLOW_PUBLIC_KEY_RETRIEVAL=true lo fuerza en otros entornos privados.
 */
export function authOptions(databaseUrl: string) {
  const host = new URL(databaseUrl).hostname;
  const privateNet = LOCAL_HOSTS.has(host) || host.endsWith('.railway.internal');
  const forced = process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true';
  const ssl = process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false' } } : {};
  return { ...(privateNet || forced ? { allowPublicKeyRetrieval: true } : {}), ...ssl };
}
