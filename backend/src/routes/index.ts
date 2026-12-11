import express, { Router } from 'express';
import * as admin from '../controllers/adminController.js';
import * as authC from '../controllers/authController.js';
import * as inv from '../controllers/invitationController.js';
import * as pub from '../controllers/publicController.js';
import * as rent from '../controllers/rentalController.js';
import { requireAuth } from '../middlewares/auth.js';
import { loginLimiter, reservationLimiter, submitLimiter } from '../middlewares/rateLimit.js';
import { loadTenant, ownEvent, ownMessage, platformOnly } from '../middlewares/tenant.js';
import { validate } from '../middlewares/validate.js';
import { UPLOAD_MIMES } from '../services/fileService.js';
import * as i from '../validators/invitationSchemas.js';
import * as v from '../validators/rentalSchemas.js';
import * as s from '../validators/schemas.js';

export const router = Router();

router.get('/health', (_req, res) => {
  res.json({ ok: true, servicio: 'alavela', hora: new Date().toISOString() });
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

router.get('/public/invitations/:slug', validate(i.slugParam, 'params'), inv.view);
router.post(
  '/public/invitations/:slug/rsvp',
  submitLimiter,
  validate(i.slugParam, 'params'),
  validate(i.rsvpSchema),
  inv.rsvp,
);
router.get('/public/files/:fileId', validate(i.fileParam, 'params'), inv.file);

// ── Rentas (Voilà)
router.get('/public/catalog', rent.catalog);
router.get('/public/catalog/photos/:photoId', validate(v.photoParam, 'params'), rent.photo);
router.post('/public/reservations', reservationLimiter, validate(v.reservationSchema), rent.reserve);

// ── Administración (JWT)
const a = Router();
a.use(requireAuth, loadTenant);
// Todo lo que cuelga de un evento o un mensaje exige que sea del cliente que pregunta.
a.use('/events/:id', ownEvent);
a.use('/messages/:id', ownMessage);

a.get('/clients', platformOnly, inv.listClients);
a.post('/clients', platformOnly, validate(i.createClientSchema), inv.createClient);
a.patch('/clients/:id', platformOnly, validate(s.idParam, 'params'), validate(i.updateClientSchema), inv.updateClient);

a.get('/catalog', platformOnly, rent.adminCatalog);
a.post('/catalog/products', platformOnly, validate(v.productSchema), rent.createProduct);
a.put('/catalog/products/:id', platformOnly, validate(s.idParam, 'params'), validate(v.productSchema), rent.updateProduct);
a.delete('/catalog/products/:id', platformOnly, validate(s.idParam, 'params'), rent.deleteProduct);
a.post('/catalog/photos', platformOnly, express.raw({ type: UPLOAD_MIMES, limit: '8mb' }), rent.uploadPhoto);
a.put('/catalog/settings', platformOnly, validate(v.settingsSchema), rent.saveSettings);
a.get('/reservations', platformOnly, rent.reservations);
a.patch('/reservations/:id', platformOnly, validate(s.idParam, 'params'), validate(v.reservationPatchSchema), rent.updateReservation);
a.delete('/reservations/:id', platformOnly, validate(s.idParam, 'params'), rent.deleteReservation);

a.post('/invitations', validate(i.createInvitationSchema), inv.create);
a.get('/events/:id/invitation', validate(s.idParam, 'params'), inv.get);
a.put('/events/:id/invitation', validate(s.idParam, 'params'), validate(i.saveInvitationSchema), inv.save);
a.post('/events/:id/files', validate(s.idParam, 'params'), express.raw({ type: UPLOAD_MIMES, limit: '8mb' }), inv.upload);
a.get('/events/:id/guests', validate(s.idParam, 'params'), inv.guests);
a.delete('/events/:id/guests/:guestId', validate(i.guestParam, 'params'), inv.removeGuest);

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
