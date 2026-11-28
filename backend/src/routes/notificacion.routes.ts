import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { crearNotificacionController } from '../controllers/notificacion.controller.js';
import { autorizar } from '../middlewares/autorizar.js';
import { validate } from '../middlewares/validate.js';
import type { NotificacionService } from '../services/notificacion.service.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const nuevaNotificacionSchema = z.object({
  canal: z.enum(['EMAIL', 'SMS', 'PUSH']),
  destino: z.string().trim().min(3).max(120),
  asunto: z.string().trim().min(2).max(150),
  mensaje: z.string().trim().min(2).max(1000),
  sucursalId: z.coerce.number().int().positive().optional(),
});

const filtroNotificacionesSchema = z.object({
  canal: z.enum(['EMAIL', 'SMS', 'PUSH']).optional(),
  estado: z.string().trim().optional(),
  limite: z.coerce.number().int().positive().optional(),
});

export const crearNotificacionRouter = (service: NotificacionService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearNotificacionController(service);

  router.use(autenticar());

  router.get('/', autorizar('reportes:ver'), validate(filtroNotificacionesSchema, 'query'), asyncHandler(c.listar));
  router.get('/resumen', autorizar('reportes:ver'), asyncHandler(c.obtenerResumen));
  router.post('/', autorizar('reportes:ver'), validate(nuevaNotificacionSchema), asyncHandler(c.enviar));

  return router;
};
