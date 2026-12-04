# Guía de despliegue — Conectar desde el Corazón

Hospital María · Departamento de TIC · Navidad 2026

Esta guía publica la plataforma en Internet:

| Pieza | Servicio | Carpeta |
|---|---|---|
| Base de datos MySQL | Railway (plantilla MySQL) | — |
| API + tiempo real (Express + Socket.IO) | Railway | `backend/` |
| Sitio web (landing, celulares, auditorio, panel) | Vercel | `frontend/` |

El orden importa: **1. Railway (base de datos y API) → 2. Vercel (sitio) → 3. volver a Railway para permitir el dominio de Vercel.**
Tiempo estimado: 30–45 minutos la primera vez.

---

## 0. Antes de empezar

1. **Cuentas:** GitHub, Railway y Vercel (Railway y Vercel pueden iniciar sesión con GitHub).
2. **Subir el código a un repositorio privado de GitHub** con las carpetas `backend/` y `frontend/` en la raíz.
   - El archivo `.gitignore` ya excluye `.env`, `node_modules/` y `dist/`: **las contraseñas locales no se suben**. Antes del primer `git push`, revisa con `git status` que no aparezca ningún `.env`.
   - `Conectar desde el Corazon.pptx` no es necesario para el sitio; súbelo solo si quieres conservarlo en el repositorio.
3. **Prepara dos secretos** (guárdalos en el gestor de contraseñas del departamento):
   - `JWT_SECRET`: 64 caracteres aleatorios. Puedes generarlo con
     `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   - `ADMIN_PASSWORD`: contraseña del administrador, **mínimo 10 caracteres**. El panel no tiene opción para cambiarla después, así que elige una definitiva.

---

## 1. Railway: base de datos y API

### 1.1 Crear el proyecto y la base de datos

1. En Railway: **New Project → Deploy a template → MySQL**. Se crea un servicio llamado `MySQL`.
2. No hace falta crear tablas: la API las crea sola al arrancar (migraciones automáticas).

### 1.2 Crear el servicio de la API

1. En el mismo proyecto: **New → GitHub Repo →** elige el repositorio.
2. En el servicio creado, **Settings → Source → Root Directory:** `backend`.
   Railway leerá `backend/railway.json`, que ya define:
   - compilación: `npm run build`
   - arranque: `npm start` (aplica migraciones y levanta el servidor)
   - verificación de salud: `/api/health`
   - **una sola réplica** (necesario para el tiempo real; ver «Escalabilidad»).
3. **Settings → Networking → Generate Domain.** Anota la URL, por ejemplo `https://conectar-api.up.railway.app`.

### 1.3 Variables de la API (pestaña *Variables*)

| Variable | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | `${{MySQL.MYSQL_URL}}` (referencia a la base de datos; usa la red privada de Railway) |
| `JWT_SECRET` | el secreto aleatorio del paso 0 |
| `JWT_EXPIRES_IN` | `12h` |
| `CORS_ORIGINS` | por ahora `https://pendiente.example`; se corrige en el paso 3 |
| `ADMIN_NAME` | `Administrador TIC` |
| `ADMIN_EMAIL` | correo del administrador |
| `ADMIN_PASSWORD` | la contraseña del paso 0 |

`PORT` no se define: Railway la asigna sola.

> La API **se niega a arrancar** en producción si `JWT_SECRET` es corto o de ejemplo, o si `CORS_ORIGINS` apunta a `localhost`. Es intencional: así no se publica con una configuración insegura.

### 1.4 Desplegar y comprobar

1. Railway despliega automáticamente al guardar las variables. En **Deployments → View logs** deben aparecer:
   ```
   ✓ migración aplicada: 001_esquema_inicial.sql
   ✓ Administrador inicial creado: <correo>
   ❤  Conectar desde el Corazón — API escuchando en el puerto … (production)
   ```
   El administrador se crea **solo en el primer arranque**, cuando la base de datos no tiene usuarios.
2. Abre `https://<tu-api>.up.railway.app/api/health`. Debe responder `{"ok":true,…}`.

---

## 2. Vercel: el sitio web

1. En Vercel: **Add New → Project →** importa el repositorio.
2. **Root Directory:** `frontend`. Vercel detecta Vite: compilación `npm run build`, salida `dist`.
3. **Environment Variables** (en *Production* y *Preview*):

   | Variable | Valor |
   |---|---|
   | `VITE_API_URL` | la URL de Railway del paso 1.2, sin `/` final |
   | `VITE_PUBLIC_URL` | la URL definitiva del sitio, por ejemplo `https://conectar-corazon.vercel.app` (o el dominio propio) |

   `VITE_PUBLIC_URL` es la dirección que se codifica en los **códigos QR**. Si después agregas un dominio propio, cámbiala y vuelve a desplegar **antes** de imprimir los QR.
4. **Deploy.** `frontend/vercel.json` ya incluye las redirecciones de una aplicación de una sola página (para que `/auditorio/…` y `/admin` funcionen al recargar) y el caché de los archivos estáticos.

> Las variables `VITE_*` se incrustan al compilar: si las cambias, haz **Redeploy**.

---

## 3. Volver a Railway: permitir el dominio del sitio

En el servicio de la API, cambia `CORS_ORIGINS` por la URL de Vercel:

```
CORS_ORIGINS=https://conectar-corazon.vercel.app
```

- Varios dominios se separan con comas: `https://conectar-corazon.vercel.app,https://corazon.hospitalmaria.org`.
- Para permitir también las vistas previas de Vercel: `https://conectar-corazon-*.vercel.app`. El comodín solo cubre los subdominios de ese proyecto.

Railway vuelve a desplegar al guardar.

---

## 4. Verificación después de publicar

Recorre esta lista con un celular **conectado a datos móviles** (fuera de la red del hospital) y con otro **en el Wi-Fi del hospital**:

- [ ] `https://<sitio>/` carga la landing con el logo y las animaciones.
- [ ] `https://<sitio>/admin/login` permite entrar con `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- [ ] Crear el evento real en el panel (por ejemplo, código `NAVIDAD2026`, capacidad estimada, moderación según se decida). Pulsar **Abrir recepción**.
- [ ] En la tarjeta **Código QR**, el enlace empieza por la URL pública (no `localhost`). Descargar el QR en PNG o SVG para imprimir.
- [ ] Abrir **Abrir auditorio** en el equipo del auditorio, pulsar **Activar sonido y comenzar** y la tecla **F** (pantalla completa).
- [ ] Escanear el QR con ambos celulares, enviar un Post-it de prueba y verlo volar al corazón. Con moderación activa, primero aprobarlo en la pestaña **Mensajes**.
- [ ] En **Configuración → Prueba de sonido → En el auditorio**, comprobar que se escuchan los parlantes del salón.
- [ ] En **Control → Conectados ahora** aparecen la pantalla y los celulares.
- [ ] Al terminar las pruebas, eliminar los mensajes de prueba en **Mensajes**. Si se quiere empezar limpio, crear un evento nuevo.

---

## 5. Prueba de carga (antes del evento)

La prueba simula el auditorio: 100 celulares y 2 pantallas conectados, envíos simultáneos, reenvíos duplicados, un cambio de capacidad en plena ráfaga y el llenado del corazón. Crea un evento temporal `CARGA-…` y lo deja **finalizado** al terminar.

Desde la carpeta `backend/` de un equipo con Node 20 o superior:

```bash
npm install
# Contra el servidor local:
npm run load-test
# Contra producción (credenciales del administrador):
ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run load-test -- --url=https://<tu-api>.up.railway.app --participants=100 --screens=2
```

En Windows PowerShell, define las variables antes de ejecutar: `$env:ADMIN_EMAIL='…'; $env:ADMIN_PASSWORD='…'`.

Resultado de referencia (equipo de desarrollo, MySQL local, 4 de diciembre de 2026):

| Medición | p50 | p95 | máx. |
|---|---|---|---|
| Carga de la página del celular | 300 ms | 437 ms | 449 ms |
| Conexión en tiempo real (102 simultáneas) | 235 ms | 349 ms | 456 ms |
| Envío de un Post-it (88 simultáneos) | 525 ms | 885 ms | 905 ms |
| Del celular a la pantalla del auditorio | 525 ms | 852 ms | 897 ms |

Las 10 verificaciones pasaron: presencia correcta, 8 de 8 duplicados detectados, cambio de capacidad en vivo, 110 notas en 110 posiciones únicas, entrega completa a las 102 conexiones, una sola celebración y 5 de 5 envíos rechazados con el corazón lleno.

> **Por qué un envío puede tardar casi 1 s con 88 a la vez:** los envíos de un mismo evento se procesan **uno detrás de otro** (bloqueo de la fila del evento) para garantizar que dos personas nunca reciban el mismo espacio. En el auditorio la gente no envía toda en el mismo milisegundo, así que la espera real es mucho menor. En producción la latencia de red se suma a estos tiempos.

**Límites que conviene conocer:**

- Se aceptan **150 envíos por minuto por dirección IP**. Todos los celulares del Wi-Fi del hospital suelen salir a Internet con la misma IP pública, así que ese es el techo de envíos por minuto en el auditorio, con holgura para 100 personas. Por eso la prueba acepta como máximo 120 participantes por ejecución desde un mismo equipo. Para cambiar el límite, edita `submitLimiter` en `backend/src/middlewares/rateLimit.ts`.
- No ejecutes la prueba de carga contra producción **durante** el evento.

---

## 6. Día del evento

**Equipo del auditorio**

- Chrome o Edge actualizado, conectado por **cable** si es posible.
- Desactivar la suspensión y el protector de pantalla, y silenciar las notificaciones del sistema.
- Abrir `https://<sitio>/auditorio/<CÓDIGO>`, pulsar **Activar sonido y comenzar** y luego **F**.
- Si el navegador bloquea el audio, basta un clic en cualquier parte de la pantalla.
- Si se corta la red, la pantalla muestra «Reconectando…» y al volver recupera el estado completo sola. No hace falta recargar.

**Moderador** (en otro equipo o tableta)

- Panel abierto en la pestaña **Mensajes**. El título de la pestaña del navegador muestra los pendientes, por ejemplo `(3) Conectar desde el Corazón…`.
- Si el corazón se llena antes de tiempo, usa **Control → Capacidad** para agregar espacios en vivo. Las notas se reorganizan sin perderse.

**Al cerrar la actividad**

1. **Cerrar recepción** (o **Finalizar evento**).
2. Descargar **Mensajes (CSV para Excel)** y **Corazón (PNG)** como recuerdo y respaldo.

---

## 7. Solución de problemas

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| La API no arranca: «Configuración de producción inválida» | `JWT_SECRET` débil o `CORS_ORIGINS` con `localhost` | Corregir las variables en Railway |
| Logs: `RSA public key is not available` o `ER_ACCESS_DENIED` | `DATABASE_URL` no usa la red privada | Usar `${{MySQL.MYSQL_URL}}`. Si se usa el proxy público de MySQL, agregar `DB_SSL=true` |
| El sitio carga pero dice que no puede conectar | `VITE_API_URL` incorrecta o CORS sin el dominio | Revisar `VITE_API_URL` (y hacer Redeploy) y `CORS_ORIGINS` |
| El QR abre `localhost` | Falta `VITE_PUBLIC_URL` | Definirla en Vercel, hacer Redeploy y volver a descargar el QR |
| No se puede iniciar sesión en el panel | Administrador no creado (ya había usuarios) o contraseña de menos de 10 caracteres | Revisar los logs del primer arranque. Para crearlo manualmente: `railway ssh` en el servicio de la API y `npm run seed:prod` |
| «Hay muchos envíos en este momento» | Más de 150 envíos por minuto desde la misma IP | Esperar unos segundos (el formulario conserva el borrador y no duplica) o ampliar el límite |
| La pantalla no suena | El navegador bloqueó el audio, o el sonido está desactivado en Configuración | Clic en la pantalla; revisar **Configuración → Sonido activo** |
| Una ruta como `/admin` da 404 al recargar | Falta `vercel.json` | Comprobar que el Root Directory de Vercel sea `frontend` |

---

## 8. Escalabilidad y respaldo

- **Una réplica de la API** es suficiente para cientos de conexiones simultáneas: 100 participantes usan una fracción mínima de su capacidad. Las salas de tiempo real viven en la memoria del proceso. Si algún día se necesitan varias réplicas, hay que agregar el adaptador de Redis de Socket.IO (`@socket.io/redis-adapter`) y un servicio Redis en Railway.
- **Reinicios:** si Railway reinicia la API, las pantallas y los celulares se reconectan solos y recuperan el estado desde la base de datos. Ningún mensaje se pierde, porque todo se guarda antes de mostrarse.
- **Respaldo:** activa los backups del servicio MySQL en Railway, si tu plan los incluye. Además, exporta el CSV al terminar. Los mensajes eliminados por moderación no se borran: quedan en la base de datos con estado `eliminado`.
