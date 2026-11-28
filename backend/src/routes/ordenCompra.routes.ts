import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { crearOrdenCompraController } from '../controllers/compras.controller.js';
import { autorizar } from '../middlewares/autorizar.js';
import { validate } from '../middlewares/validate.js';
import type { OrdenCompraService } from '../services/ordenCompra.service.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const entero = z.coerce.number().int().positive();
const id = z.object({ id: entero });
const consulta = z.object({
  estado: z.enum(['PENDIENTE', 'PARCIAL', 'RECIBIDA', 'CANCELADA']).optional(),
  proveedorId: entero.optional(),
  sucursalId: entero.optional(),
});
const nueva = z.object({
  proveedorId: z.number().int().positive(),
  sucursalId: z.number().int().positive(),
  observacion: z.string().trim().min(1).max(200).optional(),
  items: z.array(z.object({
    medicamentoId: z.number().int().positive(),
    cantidad: z.number().int().positive().max(1_000_000),
    costoUnitario: z.number().positive().max(1_000_000),
  })).min(1).max(100),
});
const recepcion = z.object({
  lineas: z.array(z.object({
    detalleId: z.number().int().positive(),
    numeroLote: z.string().trim().min(1).max(40),
    fechaFabricacion: z.iso.date(),
    fechaVencimiento: z.iso.date(),
    cantidad: z.number().int().positive().max(1_000_000),
  })).min(1).max(100),
});

/** Ordenes de compra (RF-12): ver con `compras:ver`, crear y cancelar con `compras:gestionar`, recibir con `compras:recibir`. */
export const crearOrdenCompraRouter = (service: OrdenCompraService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearOrdenCompraController(service);
  router.use(autenticar());
  router.get('/', autorizar('compras:ver'), validate(consulta, 'query'), asyncHandler(c.listar));
  router.post('/', autorizar('compras:gestionar'), validate(nueva), asyncHandler(c.crear));
  router.get('/:id', autorizar('compras:ver'), validate(id, 'params'), asyncHandler(c.obtener));
  router.put('/:id/recibir', autorizar('compras:recibir'), validate(id, 'params'), validate(recepcion), asyncHandler(c.recibir));
  router.put('/:id/cancelar', autorizar('compras:gestionar'), validate(id, 'params'), asyncHandler(c.cancelar));
  return router;
};
