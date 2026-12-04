# Conectar desde el Corazón — Backend

API REST + Socket.IO + MySQL. Hospital María · Departamento de TIC · Navidad 2026.

## Puesta en marcha local

```bash
cp .env.example .env          # completar DATABASE_URL, JWT_SECRET, ADMIN_*
npm install
npm run db:migrate            # crea la base de datos y las tablas
npm run db:seed               # crea el administrador inicial
npm run db:seed -- --demo     # (opcional) evento de práctica NAVIDAD2026, 50 espacios
npm run dev                   # http://localhost:4000/api/health
npm test                      # pruebas contra TEST_DATABASE_URL (base separada)
npm run load-test             # prueba de carga: 100 celulares + 2 pantallas (servidor encendido)
```

Publicación en Railway: ver [`../docs/DESPLIEGUE.md`](../docs/DESPLIEGUE.md). En producción:

- `npm start` aplica las migraciones y, en el primer arranque, crea el administrador definido en
  `ADMIN_EMAIL` / `ADMIN_PASSWORD` (solo si no existe ningún usuario).
- La API no arranca si `JWT_SECRET` es débil o si `CORS_ORIGINS` apunta a `localhost`.
- MySQL sin TLS: la clave RSA del servidor solo se solicita en `localhost` y en la red privada de
  Railway (`*.railway.internal`). Por Internet, usa `DB_SSL=true`.

## Garantías críticas

- **Posiciones únicas:** cada envío/aprobación bloquea la fila del evento (`SELECT … FOR UPDATE`)
  y además existe `UNIQUE (evento_id, posicion)`.
- **Sin duplicados involuntarios:** el navegador envía un UUID (`identificadorEnvio`);
  un reintento devuelve el mensaje original (HTTP 200 en lugar de 201).
- **Guardar antes de emitir:** los eventos de Socket.IO se emiten después del `COMMIT`.
- **Cambio de capacidad:** nunca por debajo de los aprobados; los Post-it fuera de rango se
  reubican en huecos libres; si capacidad = aprobados se dispara la celebración.
- **Celebración única:** se registra `celebracion_capacidad`; solo se lanza una vez por capacidad
  alcanzada. El administrador puede repetirla manualmente.
- **Eliminar ≠ borrar:** los mensajes retirados quedan con estado `eliminado` en la base de datos.

## API

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/public/events/:codigo` | Estado público (pantalla y formulario) |
| POST | `/api/public/events/:codigo/messages` | Enviar Post-it |
| POST | `/api/auth/login` | Inicio de sesión → JWT |
| GET/POST | `/api/admin/events` | Listar / crear eventos |
| GET/PATCH | `/api/admin/events/:id` | Detalle (con presencia) / editar |
| PATCH | `/api/admin/events/:id/capacity` | Cambiar capacidad en vivo |
| PATCH | `/api/admin/events/:id/config` | Sonido, tiempos, colores, máx. caracteres |
| POST | `/api/admin/events/:id/status` | `open` · `close` · `pause` · `resume` · `finish` |
| POST | `/api/admin/events/:id/celebration/replay` · `/reset` | Repetir / cerrar celebración |
| GET | `/api/admin/events/:id/messages?estado=` | Mensajes para moderar |
| POST | `/api/admin/messages/:id/approve` · `/reject` | Moderación |
| DELETE | `/api/admin/messages/:id` | Retirar mensaje inapropiado |
| GET | `/api/admin/events/:id/export.csv` | Exportar (Excel, separador `;`) |
| GET | `/api/admin/events/:id/logs` | Bitácora |
| POST | `/api/admin/events/:id/sound-test` | Prueba de sonido en las pantallas (`campana`, `llegada`, `destello`, `latido`, `union`, `musica-final`, `detener`) |

## Socket.IO

Cliente → servidor: `event:join {codigo, rol: 'pantalla'|'participante'}` y
`admin:join {eventId}` (con `auth.token`). Ambos responden con el estado completo (también al reconectar).

Servidor → clientes: `event:state`, `event:capacity-updated`, `event:paused`, `event:resumed`,
`event:completed`, `message:approved`, `message:removed`, `heart:updated`, `heart:completed`,
`celebration:start`, `celebration:reset`, `sound:test`. Solo administradores: `message:received`,
`message:rejected`, `presence:updated`.
