/**
 * Datos iniciales:
 *   npm run db:seed                 → crea el administrador definido en .env
 *   npm run db:seed -- --demo       → además crea el evento de práctica NAVIDAD2026 (50 espacios)
 *   npm run db:seed -- --demo --mensajes=30 → y lo llena con 30 Post-it de prueba aprobados
 * Los datos de prueba solo deben usarse en ensayos, nunca en el evento real.
 */
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import type { RowDataPacket } from 'mysql2';
import { COLOR_KEYS } from '../config/constants.js';
import { env } from '../config/env.js';
import { createUser } from '../services/authService.js';
import { createEvent, getEventIdByCode } from '../services/eventService.js';
import { pool } from './pool.js';
import { runMigrations } from './migrate.js';

const GESTOS = [
  'Saludar con una sonrisa a cada persona que llega a mi oficina.',
  'Escuchar con paciencia a quien me pide ayuda con su computadora.',
  'Responder cada solicitud recordando que detrás hay una persona.',
  'Ofrecer mi ayuda antes de que me la pidan.',
  'Agradecer el trabajo de mis compañeros cada día.',
  'Explicar con calma, sin tecnicismos, para que todos entiendan.',
  'Llevar un café a quien tiene un turno difícil.',
  'Tener paciencia en los días de mayor presión.',
];
const NOMBRES = ['Ana Rodríguez', 'Carlos Méndez', 'Lucía Herrera', 'José Castillo', 'María Fernanda López', 'Diego Ramírez', 'Sofía Morales', 'Andrés Vargas'];

async function main() {
  await runMigrations(env.DATABASE_URL);
  const args = process.argv.slice(2);

  let adminId: number;
  const email = env.ADMIN_EMAIL?.toLowerCase();
  if (!email || !env.ADMIN_PASSWORD) throw new Error('Define ADMIN_EMAIL y ADMIN_PASSWORD en .env');
  const [users] = await pool.execute<RowDataPacket[]>('SELECT id FROM usuarios WHERE correo = ?', [email]);
  if (users[0]) {
    adminId = users[0].id;
    console.log(`  Administrador ya existe: ${email}`);
  } else {
    adminId = await createUser(env.ADMIN_NAME, email, env.ADMIN_PASSWORD, 'admin');
    console.log(`  ✓ Administrador creado: ${email}`);
  }

  if (args.includes('--demo')) {
    let eventId: number;
    try {
      eventId = await getEventIdByCode('NAVIDAD2026');
      console.log('  Evento de práctica NAVIDAD2026 ya existe');
    } catch {
      const d = await createEvent(
        {
          nombre: 'Conectar desde el Corazón — Navidad 2026',
          descripcion: 'Actividad navideña del Departamento de TIC: Solidaridad y Humanismo.',
          codigo: 'NAVIDAD2026',
          capacidad: 50,
          moderacion: true,
        },
        adminId,
      );
      eventId = d.event.id;
      await pool.execute("UPDATE eventos SET estado = 'activo' WHERE id = ?", [eventId]);
      console.log('  ✓ Evento de práctica creado: NAVIDAD2026 (50 espacios, moderación activa)');
    }
    const n = Number(args.find((a) => a.startsWith('--mensajes='))?.split('=')[1] ?? 0);
    if (n > 0) {
      const [[{ usados }]] = await pool.query<RowDataPacket[]>(
        'SELECT COALESCE(MAX(posicion) + 1, 0) AS usados FROM mensajes WHERE evento_id = ?',
        [eventId],
      );
      for (let i = 0; i < n; i++) {
        await pool.execute(
          `INSERT INTO mensajes (evento_id, nombre_participante, mensaje, color, posicion, identificador_envio, estado, fecha_aprobacion)
           VALUES (?, ?, ?, ?, ?, ?, 'aprobado', UTC_TIMESTAMP(3))`,
          [eventId, NOMBRES[i % NOMBRES.length], GESTOS[i % GESTOS.length], COLOR_KEYS[i % COLOR_KEYS.length], Number(usados) + i, randomUUID()],
        );
      }
      console.log(`  ✓ ${n} Post-it de prueba agregados`);
    }
  }
  await pool.end();
}

main().catch(async (err) => {
  console.error('Error en seed:', err.message);
  await pool.end().catch(() => undefined);
  process.exit(1);
});
