import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { crearRespaldoController } from '../controllers/respaldo.controller.js';
import { autorizar } from '../middlewares/autorizar.js';
import { validate } from '../middlewares/validate.js';
import type { RespaldoService } from '../services/respaldo.service.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const entero = z.coerce.number().int().positive();
const idParam = z.object({ id: entero });
const generarRespaldoSchema = z.object({
  tipo: z.enum(['COMPLETO', 'DIFERENCIAL']).optional(),
});

export const crearRespaldoRouter = (service: RespaldoService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearRespaldoController(service);

  router.use(autenticar());

  router.get('/', autorizar('usuarios:gestionar'), asyncHandler(c.listar));
  router.post('/', autorizar('usuarios:gestionar'), validate(generarRespaldoSchema), asyncHandler(c.generar));
  router.post('/:id/restaurar', autorizar('usuarios:gestionar'), validate(idParam, 'params'), asyncHandler(c.restaurar));
  router.post('/depurar-expirados', autorizar('usuarios:gestionar'), asyncHandler(c.depurar));

  return router;
};
