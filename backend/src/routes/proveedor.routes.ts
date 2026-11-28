import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { PATRON_NIT } from '../config/constantes.js';
import { crearProveedorController } from '../controllers/compras.controller.js';
import { autorizar } from '../middlewares/autorizar.js';
import { validate } from '../middlewares/validate.js';
import type { ProveedorService } from '../services/proveedor.service.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const id = z.object({ id: z.coerce.number().int().positive() });
const consulta = z.object({
  texto: z.string().trim().min(1).max(100).optional(),
  estado: z.enum(['ACTIVO', 'INACTIVO']).optional(),
});

const texto = (max: number) => z.string().trim().min(1).max(max);
const campos = {
  razonSocial: texto(150),
  contactoNombre: texto(120),
  telefono: z.string().trim().regex(/^[0-9+() -]{6,20}$/, 'Telefono invalido'),
  email: z.string().trim().toLowerCase().max(120).pipe(z.email()),
};
const nuevo = z.object({ nit: z.string().trim().regex(PATRON_NIT, 'El NIT debe tener entre 7 y 13 digitos'), ...campos });
const cambios = z.object({ ...campos, estado: z.enum(['ACTIVO', 'INACTIVO']) }).partial().refine((o) => Object.keys(o).length > 0, 'Indique al menos un campo a cambiar');

/** Proveedores (RF-11): lectura con `compras:ver`, escritura con `compras:gestionar`. */
export const crearProveedorRouter = (service: ProveedorService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearProveedorController(service);
  router.use(autenticar());
  router.get('/', autorizar('compras:ver'), validate(consulta, 'query'), asyncHandler(c.listar));
  router.get('/:id', autorizar('compras:ver'), validate(id, 'params'), asyncHandler(c.obtener));
  router.post('/', autorizar('compras:gestionar'), validate(nuevo), asyncHandler(c.crear));
  router.put('/:id', autorizar('compras:gestionar'), validate(id, 'params'), validate(cambios), asyncHandler(c.actualizar));
  return router;
};
