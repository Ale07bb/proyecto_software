import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { AuthService } from '../services/auth.service.js';
import type { BitacoraService } from '../services/bitacora.service.js';
import type { TipoToken } from '../services/token.service.js';
import { crearAuthController } from '../controllers/auth.controller.js';
import { validate } from '../middlewares/validate.js';
import { asyncHandler } from '../shared/asyncHandler.js';
import { env } from '../config/env.js';

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1).max(200),
});
const codigoSchema = z.object({ codigo: z.string().regex(/^\d{6}$/, 'El codigo tiene 6 digitos') });

/** Autenticacion: login, doble factor (TOTP), sesion actual y cierre de sesion. */
export const crearAuthRouter = (
  auth: AuthService,
  bitacora: BitacoraService,
  autenticar: (tipos?: TipoToken[]) => RequestHandler,
) => {
  const router = Router();
  const c = crearAuthController(auth, bitacora);
  // Freno por IP contra fuerza bruta (30 en produccion, 1000 en desarrollo para pruebas y auditoria).
  const limitar = rateLimit({
    windowMs: 15 * 60_000,
    limit: env.NODE_ENV === 'production' ? 30 : 1000,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    message: { codigo: 'DEMASIADAS_PETICIONES', mensaje: 'Demasiados intentos, espere unos minutos' },
  });

  router.post('/login', limitar, validate(loginSchema), asyncHandler(c.login));
  router.post('/2fa/verificar', limitar, autenticar(['verificar']), validate(codigoSchema), asyncHandler(c.verificar2fa));
  router.post('/2fa/activar', autenticar(['acceso', 'enrolar']), asyncHandler(c.activar2fa));
  router.post('/2fa/confirmar', limitar, autenticar(['acceso', 'enrolar']), validate(codigoSchema), asyncHandler(c.confirmar2fa));
  router.get('/me', autenticar(), c.yo);
  router.post('/logout', autenticar(), asyncHandler(c.logout));
  return router;
};
