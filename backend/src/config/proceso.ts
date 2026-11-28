import type { Logger } from 'pino';

/**
 * Ultima red de seguridad: si algo escapa a todos los try/catch, queda en el log como `fatal`
 * (con la pila) y el proceso termina de forma ordenada para que Docker lo reinicie.
 */
export const registrarManejadoresDeProceso = (log: Logger, apagar: (codigo: number) => Promise<void>): void => {
  process.on('uncaughtException', (err) => {
    log.fatal({ err, modulo: 'proceso' }, 'Excepcion no capturada');
    void apagar(1);
  });
  process.on('unhandledRejection', (motivo) => {
    log.fatal({ err: motivo instanceof Error ? motivo : new Error(String(motivo)), modulo: 'proceso' }, 'Promesa rechazada sin manejar');
    void apagar(1);
  });
  process.on('warning', (w) => log.warn({ modulo: 'proceso', tipo: w.name }, w.message));
};
