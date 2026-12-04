# Conectar desde el Corazón

**Hospital María · Departamento de TIC · Navidad 2026**

Plataforma para la actividad navideña «Conectar desde el Corazón: Solidaridad y Humanismo».
Cada participante escanea un código QR, escribe un pequeño gesto en un Post-it digital y lo ve
volar en vivo hasta un gran corazón proyectado en el auditorio. Cuando el corazón se completa,
comienza una secuencia final cinematográfica.

| Pieza | Tecnología | Carpeta |
|---|---|---|
| Sitio web: landing, formulario, auditorio y panel | React 19 · Vite · TypeScript · Tailwind CSS 4 · Motion · Howler | [`frontend/`](frontend/README.md) |
| API y tiempo real | Node · Express 5 · Socket.IO · JWT | [`backend/`](backend/README.md) |
| Base de datos | MySQL 8+ (transacciones y bloqueos por evento) | `backend/database/` |

## Rutas del sitio

| Ruta | Quién la usa |
|---|---|
| `/` | Página institucional del evento |
| `/participar/:codigo` | Celulares de los participantes (desde el QR) |
| `/auditorio/:codigo` | Pantalla del auditorio: corazón, QR, contador, llegadas y celebración |
| `/admin/login`, `/admin` | Panel administrativo: eventos, moderación, capacidad, sonido, QR y exportaciones |

## Puesta en marcha local

Requisitos: Node 20 o superior y MySQL 8 o superior.

```bash
# 1. API (puerto 4000)
cd backend
cp .env.example .env              # completar DATABASE_URL, JWT_SECRET y ADMIN_*
npm install
npm run db:seed -- --demo         # tablas + administrador + evento de práctica NAVIDAD2026
npm run dev

# 2. Sitio (puerto 5173), en otra terminal
cd frontend
npm install
npm run dev
```

- Abre `http://localhost:5173`. Para probar con un celular en el mismo Wi-Fi, abre `http://<IP-de-tu-PC>:5173`.
- Panel: `http://localhost:5173/admin`, con `ADMIN_EMAIL` y `ADMIN_PASSWORD` del `.env`.
- Auditorio de práctica: `http://localhost:5173/auditorio/NAVIDAD2026`.

## Pruebas

```bash
cd backend  && npm test           # 33 pruebas: concurrencia, API y tiempo real (base de datos aparte)
cd frontend && npm test           # 17 pruebas del algoritmo del corazón
cd backend  && npm run load-test  # carga: 100 celulares + 2 pantallas (servidor encendido)
```

> En Windows, ejecuta las pruebas desde una ruta con la unidad en mayúscula (`C:\…`).

## Publicación

La guía paso a paso para Railway (MySQL + API) y Vercel (sitio) está en
**[docs/DESPLIEGUE.md](docs/DESPLIEGUE.md)**. Incluye las variables de entorno, la lista de
verificación, la prueba de carga, la checklist del día del evento y la solución de problemas.

## Audio

- **Música:** generada para el evento con ElevenLabs Music (vía Higgsfield), instrumental. Está en `frontend/public/audio/musica-*.mp3`. Hay dos versiones de cada pista; la que suena se elige en `MUSIC` de `frontend/src/lib/sound.ts`.
- **Efectos:** campana, llegada, destello, latido y unión. Son sintetizados por el propio proyecto (`frontend/scripts/generate-sfx.mjs`) y libres de derechos de terceros.
