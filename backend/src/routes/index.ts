import { Router } from 'express';
import * as admin from '../controllers/adminController.js';
import * as authC from '../controllers/authController.js';
import * as pub from '../controllers/publicController.js';
import { requireAuth } from '../middlewares/auth.js';
import { loginLimiter, submitLimiter } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import * as s from '../validators/schemas.js';

export const router = Router();

router.get('/health', (_req, res) => {
  res.json({ ok: true, servicio: 'conectar-corazon', hora: new Date().toISOString() });
});

// ── Autenticación
router.post('/auth/login', loginLimiter, validate(s.loginSchema), authC.login);
router.get('/auth/me', requireAuth, authC.me);

// ── Público (participantes y pantalla del auditorio)
router.get('/public/current', pub.current);
router.get('/public/events/:codigo', validate(s.codeParam, 'params'), pub.getEventByCode);
router.post(
  '/public/events/:codigo/messages',
  submitLimiter,
  validate(s.codeParam, 'params'),
  validate(s.submitSchema),
  pub.submit,
);

// ── Administración (JWT)
const a = Router();
a.use(requireAuth);
a.get('/events', admin.list);
a.post('/events', validate(s.createEventSchema), admin.create);
a.get('/events/:id', validate(s.idParam, 'params'), admin.detail);
a.patch('/events/:id', validate(s.idParam, 'params'), validate(s.updateEventSchema), admin.update);
a.get('/events/:id/state', validate(s.idParam, 'params'), admin.state);
a.patch('/events/:id/capacity', validate(s.idParam, 'params'), validate(s.capacitySchema), admin.capacity);
a.patch('/events/:id/config', validate(s.idParam, 'params'), validate(s.configSchema), admin.config);
a.post('/events/:id/status', validate(s.idParam, 'params'), validate(s.statusSchema), admin.status);
a.post('/events/:id/celebration/replay', validate(s.idParam, 'params'), admin.replay);
a.post('/events/:id/celebration/reset', validate(s.idParam, 'params'), admin.reset);
a.post('/events/:id/sound-test', validate(s.idParam, 'params'), validate(s.soundTestSchema), admin.soundTest);
a.get('/events/:id/messages', validate(s.idParam, 'params'), validate(s.messageFilterSchema, 'query'), admin.listMessages);
a.get('/events/:id/export.csv', validate(s.idParam, 'params'), admin.exportCsv);
a.get('/events/:id/logs', validate(s.idParam, 'params'), admin.logs);
a.post('/messages/:id/approve', validate(s.idParam, 'params'), admin.approve);
a.post('/messages/:id/reject', validate(s.idParam, 'params'), admin.reject);
a.delete('/messages/:id', validate(s.idParam, 'params'), admin.remove);
router.use('/admin', a);
