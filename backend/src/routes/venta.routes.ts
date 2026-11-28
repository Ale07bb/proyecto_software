import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { crearVentaController } from '../controllers/venta.controller.js';
import { autorizar } from '../middlewares/autorizar.js';
import { validate } from '../middlewares/validate.js';
import type { VentaService } from '../services/venta.service.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const entero = z.coerce.number().int().positive();
const id = z.object({ id: entero });
const consulta = z.object({
  sucursalId: entero.optional(),
  estado: z.enum(['COMPLETADA', 'ANULADA']).optional(),
  limite: entero.max(100).optional(),
});
const nueva = z.object({
  sucursalId: z.number().int().positive().optional(),
  items: z.array(z.object({
    medicamentoId: z.number().int().positive(),
    cantidad: z.number().int().positive().max(10_000),
  })).min(1).max(200),
});
const anulacion = z.object({ motivo: z.string().trim().min(5, 'Explique el motivo (minimo 5 caracteres)').max(200) });

/** Ventas (RF-08 a RF-10): vender con `ventas:vender`, consultar con `ventas:ver`, anular con `ventas:anular`. */
export const crearVentaRouter = (service: VentaService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearVentaController(service);
  router.use(autenticar());
  router.post('/', autorizar('ventas:vender'), validate(nueva), asyncHandler(c.crear));
  router.get('/', autorizar('ventas:ver'), validate(consulta, 'query'), asyncHandler(c.listar));
  router.get('/:id', autorizar('ventas:ver'), validate(id, 'params'), asyncHandler(c.obtener));
  router.get('/:id/comprobante', autorizar('ventas:ver'), validate(id, 'params'), asyncHandler(c.comprobante));
  router.post('/:id/anular', autorizar('ventas:anular'), validate(id, 'params'), validate(anulacion), asyncHandler(c.anular));
  return router;
};
