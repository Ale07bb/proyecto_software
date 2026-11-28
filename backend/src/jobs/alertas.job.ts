import type { Logger } from 'pino';
import { INTERVALO_ALERTAS_MS } from '../config/constantes.js';
import type { AlertaService } from '../services/alerta.service.js';

/**
 * Tarea programada: revisa vencimientos y stock bajo, bloquea los lotes vencidos y crea las alertas.
 * Corre al arrancar y luego cada hora. Un fallo se registra pero nunca tumba el servidor.
 * Devuelve la funcion que la detiene (para el cierre ordenado y las pruebas).
 */
export const programarAlertas = (servicio: AlertaService, log: Logger, cadaMs: number = INTERVALO_ALERTAS_MS): (() => void) => {
  const ejecutar = () =>
    servicio.generar(null).catch((err: unknown) => {
      log.error({ err, modulo: 'alertas.job' }, 'Fallo la generacion programada de alertas');
    });
  const inicial = setTimeout(() => void ejecutar(), 5000);
  const periodico = setInterval(() => void ejecutar(), cadaMs);
  // No deben mantener vivo el proceso si el servidor se cierra.
  inicial.unref();
  periodico.unref();
  return () => {
    clearTimeout(inicial);
    clearInterval(periodico);
  };
};
