import { Router } from 'express';
import type { SaludService } from '../services/salud.service.js';
import { crearSaludController } from '../controllers/salud.controller.js';
import { asyncHandler } from '../shared/asyncHandler.js';

/** /api/health = el proceso responde. /api/health/ready = ademas la base de datos responde. */
export const crearSaludRouter = (service: SaludService) => {
  const router = Router();
  const c = crearSaludController(service);
  router.get('/', c.vivo);
  router.get('/ready', asyncHandler(c.listo));
  return router;
};
