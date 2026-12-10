import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { corsOriginCallback } from './config/cors.js';
import { errorHandler, notFoundHandler } from './middlewares/error.js';
import { apiLimiter } from './middlewares/rateLimit.js';
import { router } from './routes/index.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Railway / Vercel entregan la IP real en X-Forwarded-For
  app.use(helmet());
  app.use(cors({ origin: corsOriginCallback, exposedHeaders: ['Content-Disposition'], maxAge: 600 }));
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', apiLimiter, router);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
