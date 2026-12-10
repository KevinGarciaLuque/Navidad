# Alavela

**Invitaciones que cobran vida**

Plataforma para crear invitaciones digitales de bodas, XV años, cumpleaños y otras celebraciones.
Cada invitado puede escanear un código QR, escribir sus buenos deseos en un Post-it digital y verlo
volar en vivo hasta un gran corazón proyectado en la fiesta. Cuando el corazón se completa,
comienza una secuencia final cinematográfica.

| Pieza | Tecnología | Carpeta |
|---|---|---|
| Sitio web: página principal, invitaciones, muro y panel | React 19 · Vite · TypeScript · Tailwind CSS 4 · Motion · Howler | [`frontend/`](frontend/README.md) |
| API y tiempo real | Node · Express 5 · Socket.IO · JWT | [`backend/`](backend/README.md) |
| Base de datos | MySQL 8+ (transacciones y bloqueos por evento) | `backend/database/` |

## Invitaciones (multi-cliente)

El mismo sistema se renta a terceros para invitaciones de bodas, XV años, cumpleaños y otros eventos.

- **Dueño de la plataforma** (el administrador inicial): en `/admin/clientes` crea clientes, define cuántos eventos incluye su plan, hasta cuándo tienen acceso, y puede suspenderlos.
- **Cliente:** entra en `/admin`, crea su invitación, enciende los módulos que quiera, publica y comparte por WhatsApp o QR. Solo ve sus propios eventos.
- **Invitado:** abre `/i/<enlace>` sin registrarse, confirma asistencia y deja un Post-it en el muro del corazón.

Módulos: sobre animado, cuenta regresiva, detalles, itinerario, mapa, video, galería tipo historias, música, Spotify, confirmación de asistencia, muro del corazón, datos bancarios y WhatsApp. Diseños: Mariposa marfil, Rosa y oro, Noche dorada, Jardín y Fiesta.

Las fotos y la música que suben los clientes se guardan en MySQL (tabla `archivos`, máximo 60 MB por evento). Si el negocio crece, conviene moverlas a un almacenamiento de archivos.

## Rutas del sitio

| Ruta | Quién la usa |
|---|---|
| `/` | Página principal de Alavela. El botón de contacto por WhatsApp se activa con `VITE_CONTACT_WHATSAPP` |
| `/participar/:codigo` | Celulares de los participantes (desde el QR) |
| `/auditorio/:codigo` | Pantalla del auditorio: corazón, QR, contador, llegadas y celebración |
| `/i/:enlace` | Invitación que reciben los invitados |
| `/admin/login`, `/admin` | Panel: eventos, invitaciones, moderación, capacidad, sonido, QR y exportaciones |
| `/admin/clientes` | Clientes y planes (solo el dueño de la plataforma) |

## Puesta en marcha local

Requisitos: Node 20 o superior y MySQL 8 o superior.

```bash
# 1. API (puerto 4000)
cd backend
cp .env.example .env              # completar DATABASE_URL, JWT_SECRET y ADMIN_*
npm install
npm run db:seed -- --demo         # tablas + administrador + evento de práctica PRACTICA
npm run dev

# 2. Sitio (puerto 5173), en otra terminal
cd frontend
npm install
npm run dev
```

- Abre `http://localhost:5173`. Para probar con un celular en el mismo Wi-Fi, abre `http://<IP-de-tu-PC>:5173`.
- Panel: `http://localhost:5173/admin`, con `ADMIN_EMAIL` y `ADMIN_PASSWORD` del `.env`.
- Auditorio de práctica: `http://localhost:5173/auditorio/PRACTICA`.

## Pruebas

```bash
cd backend  && npm test           # 62 pruebas: concurrencia, API, tiempo real y separación entre clientes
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
