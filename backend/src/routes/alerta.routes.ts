import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { AlertaService } from '../services/alerta.service.js';
import { crearAlertaController } from '../controllers/alerta.controller.js';
import { validate } from '../middlewares/validate.js';
import { autorizar } from '../middlewares/autorizar.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const consulta = z.object({
  estado: z.enum(['ABIERTA', 'ATENDIDA', 'RESUELTA']).optional(),
  sucursalId: z.coerce.number().int().positive().optional(),
  tipo: z.enum(['VENCIMIENTO_PROXIMO', 'LOTE_VENCIDO', 'STOCK_BAJO']).optional(),
});
const id = z.object({ id: z.coerce.number().int().positive() });

/** Alertas de vencimiento y stock bajo (RF-05, RF-06). Generarlas a pedido equivale a correr la tarea programada. */
export const crearAlertaRouter = (service: AlertaService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearAlertaController(service);
  router.use(autenticar());
  router.get('/', autorizar('inventario:ver'), validate(consulta, 'query'), asyncHandler(c.listar));
  router.post('/generar', autorizar('inventario:registrar'), asyncHandler(c.generar));
  router.put('/:id/atender', autorizar('inventario:registrar'), validate(id, 'params'), asyncHandler(c.atender));
  return router;
};
