import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { RolService } from '../services/rol.service.js';
import { crearRolController } from '../controllers/rol.controller.js';
import { validate } from '../middlewares/validate.js';
import { autorizar } from '../middlewares/autorizar.js';
import { asyncHandler } from '../shared/asyncHandler.js';
import { PERMISOS } from '../shared/permisos.js';

const id = z.object({ id: z.coerce.number().int().positive() });
const cuerpo = z.object({ permisos: z.array(z.enum(PERMISOS)).max(PERMISOS.length) });

export const crearRolRouter = (service: RolService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearRolController(service);
  router.use(autenticar(), autorizar('usuarios:gestionar'));
  router.get('/', asyncHandler(c.listar));
  router.put('/:id/permisos', validate(id, 'params'), validate(cuerpo), asyncHandler(c.actualizarPermisos));
  return router;
};
