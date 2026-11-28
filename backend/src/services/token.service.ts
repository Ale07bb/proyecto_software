import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../shared/errors.js';

/** acceso: sesion completa · verificar: paso previo al codigo 2FA · enrolar: obligado a activar 2FA antes de entrar. */
export type TipoToken = 'acceso' | 'verificar' | 'enrolar';

export interface ClaimsToken {
  sub: number;
  tipo: TipoToken;
}

const DURACION_TEMPORAL = '5m';

/** Firma y verifica JWT (HS256). El secreto viene de la configuracion y nunca se escribe en el codigo. */
export class TokenService {
  constructor(
    private readonly secreto: string,
    private readonly duracionAcceso: string,
  ) {}

  emitir(usuarioId: number, tipo: TipoToken): string {
    const expiresIn = (tipo === 'acceso' ? this.duracionAcceso : DURACION_TEMPORAL) as jwt.SignOptions['expiresIn'];
    return jwt.sign({ tipo }, this.secreto, { subject: String(usuarioId), expiresIn, algorithm: 'HS256' });
  }

  verificar(token: string): ClaimsToken {
    try {
      const payload = jwt.verify(token, this.secreto, { algorithms: ['HS256'] });
      if (typeof payload === 'string' || !payload.sub || !['acceso', 'verificar', 'enrolar'].includes(payload.tipo)) {
        throw new Error('claims invalidos');
      }
      return { sub: Number(payload.sub), tipo: payload.tipo as TipoToken };
    } catch {
      throw UnauthorizedError('Sesion invalida o vencida');
    }
  }
}
