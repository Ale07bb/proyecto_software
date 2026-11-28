import type { UsuarioDTO } from '../repositories/usuario.repository.js';
import type { TipoToken } from '../services/token.service.js';

declare global {
  namespace Express {
    interface Request {
      /** Sesion del usuario autenticado (la fija el middleware `autenticar`). */
      sesion?: { usuario: UsuarioDTO; tipo: TipoToken };
    }
  }
}
export {};
