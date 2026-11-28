import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { LogClienteService } from '../services/logCliente.service.js';
import { crearLogClienteController } from '../controllers/logCliente.controller.js';
import { validate } from '../middlewares/validate.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const reporteSchema = z.object({
  nivel: z.enum(['error', 'warn']),
  mensaje: z.string().trim().min(1).max(500),
  origen: z.string().max(100).optional(),
  pila: z.string().max(4000).optional(),
  url: z.string().max(300).optional(),
  idPeticion: z.string().max(64).optional(),
  usuarioId: z.number().int().positive().optional(),
});

/** Publico a proposito (el frontend puede fallar antes de iniciar sesion), por eso va limitado por IP y con tamanos maximos. */
export const crearLogClienteRouter = (service: LogClienteService) => {
  const router = Router();
  const c = crearLogClienteController(service);
  const limite = rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false });
  router.post('/cliente', limite, validate(reporteSchema), asyncHandler(c.registrar));
  return router;
};
