import type { Logger } from 'pino';

export interface ReporteCliente {
  nivel: 'error' | 'warn';
  mensaje: string;
  origen?: string;
  pila?: string;
  url?: string;
  idPeticion?: string;
  usuarioId?: number;
}

/** Recibe los errores que ocurren en el navegador y los deja en el mismo log que los del servidor. */
export class LogClienteService {
  constructor(private readonly log: Logger) {}

  registrar(r: ReporteCliente, ip: string | null): void {
    const { nivel, mensaje, ...contexto } = r;
    this.log[nivel]({ ...contexto, ip, modulo: 'cliente' }, mensaje);
  }
}
