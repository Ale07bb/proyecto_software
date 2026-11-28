import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { UsuarioService } from '../services/usuario.service.js';
import { crearUsuarioController } from '../controllers/usuario.controller.js';
import { validate } from '../middlewares/validate.js';
import { autorizar } from '../middlewares/autorizar.js';
import { asyncHandler } from '../shared/asyncHandler.js';
import { passwordSchema } from '../shared/password.js';

const id = z.object({ id: z.coerce.number().int().positive() });
const consulta = z.object({
  rolId: z.coerce.number().int().positive().optional(),
  sucursalId: z.coerce.number().int().positive().optional(),
  estado: z.enum(['ACTIVO', 'INACTIVO']).optional(),
  texto: z.string().trim().min(1).max(100).optional(),
});
const nuevo = z.object({
  nombre: z.string().trim().min(3).max(120),
  email: z.string().trim().toLowerCase().max(120).pipe(z.email()),
  password: passwordSchema,
  rolId: z.number().int().positive(),
  sucursalId: z.number().int().positive(),
});
const cambios = z
  .object({
    nombre: z.string().trim().min(3).max(120).optional(),
    rolId: z.number().int().positive().optional(),
    sucursalId: z.number().int().positive().optional(),
    estado: z.enum(['ACTIVO', 'INACTIVO']).optional(),
  })
  .refine((o) => Object.keys(o).length > 0, 'Indique al menos un campo a cambiar');
const clave = z.object({ password: passwordSchema });

export const crearUsuarioRouter = (service: UsuarioService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearUsuarioController(service);
  router.use(autenticar(), autorizar('usuarios:gestionar'));
  router.get('/', validate(consulta, 'query'), asyncHandler(c.listar));
  router.get('/:id', validate(id, 'params'), asyncHandler(c.obtener));
  router.post('/', validate(nuevo), asyncHandler(c.crear));
  router.put('/:id', validate(id, 'params'), validate(cambios), asyncHandler(c.actualizar));
  router.put('/:id/clave', validate(id, 'params'), validate(clave), asyncHandler(c.restablecerClave));
  return router;
};
