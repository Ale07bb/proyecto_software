import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { TransferenciaService } from '../services/transferencia.service.js';
import { crearTransferenciaController } from '../controllers/transferencia.controller.js';
import { validate } from '../middlewares/validate.js';
import { autorizar } from '../middlewares/autorizar.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const id = z.object({ id: z.coerce.number().int().positive() });
const consulta = z.object({
  estado: z.enum(['SOLICITADA', 'APROBADA', 'DESPACHADA', 'RECEPCIONADA']).optional(),
  sucursalId: z.coerce.number().int().positive().optional(),
});
const solicitud = z.object({
  origenId: z.number().int().positive(),
  destinoId: z.number().int().positive(),
  observacion: z.string().trim().min(1).max(200).optional(),
  items: z.array(z.object({ medicamentoId: z.number().int().positive(), cantidad: z.number().int().positive().max(100_000) })).min(1).max(50),
});

/** Cada paso exige su propio permiso: solicitar, aprobar, despachar y recibir los hacen personas distintas (separacion de funciones). */
export const crearTransferenciaRouter = (service: TransferenciaService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearTransferenciaController(service);
  router.use(autenticar());
  router.get('/', autorizar('transferencias:ver'), validate(consulta, 'query'), asyncHandler(c.listar));
  router.post('/', autorizar('transferencias:solicitar'), validate(solicitud), asyncHandler(c.solicitar));
  router.get('/:id', autorizar('transferencias:ver'), validate(id, 'params'), asyncHandler(c.obtener));
  router.get('/:id/guia', autorizar('transferencias:ver'), validate(id, 'params'), asyncHandler(c.guia));
  router.put('/:id/aprobar', autorizar('transferencias:aprobar'), validate(id, 'params'), asyncHandler(c.aprobar));
  router.put('/:id/despachar', autorizar('transferencias:despachar'), validate(id, 'params'), asyncHandler(c.despachar));
  router.put('/:id/recibir', autorizar('transferencias:recibir'), validate(id, 'params'), asyncHandler(c.recibir));
  return router;
};
