# Conectar desde el Corazón — Frontend

React + Vite + TypeScript + Tailwind CSS 4 + Motion. Hospital María · Departamento de TIC · Navidad 2026.

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:5173 (el backend debe correr en :4000)
npm test           # pruebas del algoritmo del corazón
npm run build
```

Para probar desde un celular en la misma red Wi-Fi, abre `http://<IP-de-tu-PC>:5173`.
En desarrollo el frontend usa automáticamente `http://<IP-de-tu-PC>:4000` como API.

> **Windows:** ejecuta `npm test` desde una ruta con la unidad en mayúscula (`C:\programacion\…`).
> Con `c:\` en minúscula Vitest carga dos copias de sí mismo y las pruebas fallan con
> «Cannot read properties of undefined (reading 'config')».

## Rutas

| Ruta | Pantalla |
|---|---|
| `/` | Landing institucional |
| `/participar/:codigo` | Formulario para celulares (QR) |
| `/auditorio/:codigo` | Pantalla del auditorio |
| `/admin/login` | Inicio de sesión del administrador |
| `/admin` | Eventos: lista y creación |
| `/admin/eventos/:id` | Control, mensajes (moderación), configuración e historial |

## Corazón dinámico (`src/lib/heart.ts`)

La silueta sale de la curva paramétrica clásica del corazón. Para cada tamaño de nota se
calculan filas centradas dentro de la silueta; se elige la combinación (tamaño, desfase de filas,
tolerancia de borde) que más se parece al corazón (F-beta sobre una rejilla con sumas
acumuladas) y el excedente se retira de las filas más apretadas, por pares en los lóbulos.
Resultado: **exactamente N espacios**, simétricos, centrados y sin superposiciones, en ~5 ms
para 100 notas. El índice de cada espacio coincide con `posicion` en la base de datos.

Efectos reducidos en equipos modestos: se detecta automáticamente, o se fuerza con `?efectos=bajo`.

## Variables de entorno

Ver `.env.example`:

- `VITE_API_URL`: URL de la API (Railway). En desarrollo se usa `http://<host>:4000`.
- `VITE_PUBLIC_URL`: URL pública del sitio. Es la que se codifica en los códigos QR.

Se incrustan al compilar. Publicación en Vercel: ver [`../docs/DESPLIEGUE.md`](../docs/DESPLIEGUE.md).
