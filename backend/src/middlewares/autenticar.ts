import type { RequestHandler } from 'express';
import type { TipoToken, TokenService } from '../services/token.service.js';
import type { AuthService } from '../services/auth.service.js';
import { UnauthorizedError } from '../shared/errors.js';
import { asyncHandler } from '../shared/asyncHandler.js';

/**
 * Fabrica del middleware de autenticacion. Verifica el token Bearer, comprueba que el usuario siga activo
 * y deja la sesion en req.sesion. `tiposPermitidos` separa la sesion completa de los pasos intermedios del 2FA.
 */
export const crearAutenticar =
  (tokens: TokenService, auth: Pick<AuthService, 'obtenerSesion'>) =>
  (tiposPermitidos: TipoToken[] = ['acceso']): RequestHandler =>
    asyncHandler(async (req, _res, next) => {
      const cabecera = req.headers.authorization ?? '';
      if (!cabecera.startsWith('Bearer ')) throw UnauthorizedError('Falta el token de acceso');
      const claims = tokens.verificar(cabecera.slice(7));
      if (!tiposPermitidos.includes(claims.tipo)) throw UnauthorizedError('Token no valido para esta operacion');
      req.sesion = { usuario: await auth.obtenerSesion(claims.sub), tipo: claims.tipo };
      next();
    });
