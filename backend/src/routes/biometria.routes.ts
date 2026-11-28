import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { crearBiometriaController } from '../controllers/biometria.controller.js';
import { validate } from '../middlewares/validate.js';
import type { BiometriaService } from '../services/biometria.service.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const registrarCredencialSchema = z.object({
  credentialId: z.string().trim().min(5).max(255),
  publicKey: z.string().trim().min(5),
  dispositivo: z.string().trim().max(100).optional(),
  usuarioId: z.coerce.number().int().positive().optional(),
});

const verificarAccesoSchema = z.object({
  credentialId: z.string().trim().max(255).optional(),
  desafio: z.string().trim().optional(),
  lectorSimulado: z.boolean().optional(),
  usuarioId: z.coerce.number().int().positive().optional(),
  sucursalId: z.coerce.number().int().positive().optional(),
  rolNombre: z.string().trim().optional(),
});

const desafioBodySchema = z.object({
  usuarioId: z.coerce.number().int().positive().optional(),
}).optional();

const filtroAccesosSchema = z.object({
  sucursalId: z.coerce.number().int().positive().optional(),
  resultado: z.string().trim().optional(),
  limite: z.coerce.number().int().positive().optional(),
});

export const crearBiometriaRouter = (service: BiometriaService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearBiometriaController(service);

  router.use(autenticar());

  router.post('/desafio', validate(desafioBodySchema), asyncHandler(c.desafio));
  router.post('/registrar', validate(registrarCredencialSchema), asyncHandler(c.registrar));
  router.post('/verificar', validate(verificarAccesoSchema), asyncHandler(c.verificar));
  router.get('/accesos', validate(filtroAccesosSchema, 'query'), asyncHandler(c.accesos));

  return router;
};
