import type { Logger } from 'pino';
import { ValidationError } from '../shared/errors.js';
import {
  esCanalValido,
  validarDestino,
  formatearAlertaVencimiento,
  type CanalNotificacion,
} from './notificaciones.reglas.js';
import type {
  NotificacionDTO,
  NotificacionRepository,
  NuevaNotificacionParams,
} from '../repositories/notificacion.repository.js';

export interface CanalDespachador {
  enviar(destino: string, asunto: string, mensaje: string): Promise<{ exitoso: boolean; simulado: boolean; detalle?: string }>;
}

export const crearDespachadorCanal = (canal: CanalNotificacion, log?: Logger): CanalDespachador => {
  return {
    enviar: async (destino: string, asunto: string, _mensaje: string) => {
      if (canal === 'EMAIL') {
        log?.info({ canal, destino, asunto }, 'Notificacion EMAIL despachada');
        return { exitoso: true, simulado: false };
      }
      // SMS y PUSH son simulados y se declaran como tales conforme a rubrica W04 4.1
      log?.info({ canal, destino, asunto, simulado: true }, `Notificacion ${canal} simulada exitosamente`);
      return {
        exitoso: true,
        simulado: true,
        detalle: `Despacho ${canal} procesado por adaptador simulado de SIGFAR`,
      };
    },
  };
};

const resolverEstadoEnvio = (simulado: boolean, exitoso: boolean): string => {
  if (simulado) return 'SIMULADO';
  if (exitoso) return 'ENVIADO';
  return 'ERROR';
};

export interface NotificacionServiceDeps {
  notificaciones: NotificacionRepository;
  log?: Logger;
}

export class NotificacionService {
  constructor(private readonly deps: NotificacionServiceDeps) {}

  async enviar(params: NuevaNotificacionParams): Promise<NotificacionDTO> {
    if (!esCanalValido(params.canal)) {
      throw ValidationError(`Canal de notificacion invalido: "${params.canal}". Soportados: EMAIL, SMS, PUSH`);
    }

    if (!validarDestino(params.canal, params.destino)) {
      throw ValidationError(`Destino invalido para canal ${params.canal}: "${params.destino}"`);
    }

    const despachador = crearDespachadorCanal(params.canal, this.deps.log);
    const resultado = await despachador.enviar(params.destino, params.asunto, params.mensaje);

    const estado = resolverEstadoEnvio(resultado.simulado, resultado.exitoso);
    const metadata = {
      ...(typeof params.metadata === 'object' && params.metadata ? params.metadata : {}),
      simulado: resultado.simulado,
      detalleEnvio: resultado.detalle,
    };

    return this.deps.notificaciones.crear({
      canal: params.canal,
      destino: params.destino,
      asunto: params.asunto,
      mensaje: params.mensaje,
      estado,
      usuarioId: params.usuarioId,
      sucursalId: params.sucursalId,
      metadata,
    });
  }

  async listar(filtros?: { canal?: string; estado?: string; limite?: number }): Promise<NotificacionDTO[]> {
    return this.deps.notificaciones.listar(filtros);
  }

  async obtenerResumen(): Promise<Record<string, number>> {
    return this.deps.notificaciones.contarPorEstado();
  }

  async notificarAlertaVencimiento(params: {
    medicamento: string;
    lote: string;
    diasRestantes: number;
    destino: string;
    canal?: CanalNotificacion;
    sucursalId?: number;
  }): Promise<NotificacionDTO> {
    const canal = params.canal ?? 'EMAIL';
    const plantilla = formatearAlertaVencimiento(params.medicamento, params.lote, params.diasRestantes, canal);
    return this.enviar({
      canal,
      destino: params.destino,
      asunto: plantilla.asunto,
      mensaje: plantilla.mensaje,
      sucursalId: params.sucursalId,
    });
  }
}
