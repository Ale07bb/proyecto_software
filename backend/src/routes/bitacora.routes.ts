import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { BitacoraService } from '../services/bitacora.service.js';
import { crearBitacoraController } from '../controllers/bitacora.controller.js';
import { validate } from '../middlewares/validate.js';
import { autorizar } from '../middlewares/autorizar.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const consulta = z.object({
  usuarioId: z.coerce.number().int().positive().optional(),
  accion: z.string().trim().min(1).max(50).optional(),
  entidad: z.string().trim().min(1).max(50).optional(),
  desde: z.coerce.date().optional(),
  hasta: z.coerce.date().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  tamano: z.coerce.number().int().min(1).max(100).default(25),
});

/** Consulta de la bitacora de auditoria (solo lectura; el trigger de la base impide modificarla). */
export const crearBitacoraRouter = (service: BitacoraService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearBitacoraController(service);
  router.use(autenticar(), autorizar('bitacora:ver'));
  router.get('/', validate(consulta, 'query'), asyncHandler(c.listar));
  return router;
};
