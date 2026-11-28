import { Router } from 'express';
import { z } from 'zod';
import type { SucursalService } from '../services/sucursal.service.js';
import { crearSucursalController } from '../controllers/sucursal.controller.js';
import { validate } from '../middlewares/validate.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const querySchema = z.object({ ciudad: z.string().trim().min(1).optional(), estado: z.enum(['ACTIVA', 'INACTIVA']).optional() });
const paramsSchema = z.object({ id: z.coerce.number().int().positive() });

/** Capa de rutas: URL + validacion de entrada + controlador. */
export const crearSucursalRouter = (service: SucursalService) => {
  const router = Router();
  const c = crearSucursalController(service);
  router.get('/', validate(querySchema, 'query'), asyncHandler(c.listar));
  router.get('/:id', validate(paramsSchema, 'params'), asyncHandler(c.obtener));
  return router;
};
