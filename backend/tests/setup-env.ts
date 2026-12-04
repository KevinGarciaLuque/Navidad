import 'dotenv/config';

// Las pruebas nunca tocan la base de datos real del evento.
if (!process.env.TEST_DATABASE_URL) throw new Error('Define TEST_DATABASE_URL en .env para ejecutar las pruebas');
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.NODE_ENV = 'test';
