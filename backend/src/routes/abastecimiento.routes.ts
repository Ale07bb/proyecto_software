import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { crearAbastecimientoController } from '../controllers/compras.controller.js';
import { autorizar } from '../middlewares/autorizar.js';
import { validate } from '../middlewares/validate.js';
import type { PrecioService } from '../services/precio.service.js';
import type { ReposicionService } from '../services/reposicion.service.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const entero = z.coerce.number().int().positive();
const consultaReposicion = z.object({ sucursalId: entero.optional() });
const consultaPrecios = z.object({ texto: z.string().trim().min(1).max(100).optional() });
const nuevoPrecio = z.object({ precioVentaBase: z.number().positive().max(1_000_000) });

/** Reposicion sugerida y precios con margen (W04 3 y 4). Se monta en la raiz de /api, con autenticacion ruta por ruta. */
export const crearAbastecimientoRouter = (reposicion: ReposicionService, precios: PrecioService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearAbastecimientoController(reposicion, precios);
  const sesion = autenticar();
  router.get('/reposicion/sugerida', sesion, autorizar('compras:ver'), validate(consultaReposicion, 'query'), asyncHandler(c.sugerida));
  router.get('/precios', sesion, autorizar('compras:ver'), validate(consultaPrecios, 'query'), asyncHandler(c.precios));
  router.put('/medicamentos/:id/precio', sesion, autorizar('compras:gestionar'), validate(z.object({ id: entero }), 'params'), validate(nuevoPrecio), asyncHandler(c.fijarPrecio));
  return router;
};
