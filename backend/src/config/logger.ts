import pino, { type Logger, type LoggerOptions, type TransportTargetOptions } from 'pino';
import { join } from 'node:path';
import { env } from './env.js';

const CENSURA = '[REDACTADO]';

/** Campos que nunca deben llegar a un archivo de log. */
export const CAMPOS_REDACTADOS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  'req.body.password',
  '*.password',
  '*.passwordHash',
  '*.token',
  '*.tokenTemporal',
  '*.totpSecreto',
  '*.secreto',
];

export const nivelPorDefecto = (): string => {
  if (env.NODE_ENV === 'test') return 'silent';
  return env.LOG_LEVEL ?? (env.NODE_ENV === 'production' ? 'info' : 'debug');
};

const archivoRotativo = (nombre: string, level: string): TransportTargetOptions => ({
  target: 'pino-roll',
  level,
  options: {
    file: join(env.LOG_DIR, nombre),
    frequency: 'daily',
    size: '10m',
    dateFormat: 'yyyy-MM-dd',
    mkdir: true,
    limit: { count: 14 },
  },
});

/** Pantalla legible en desarrollo; JSON en produccion (lo recogen Docker y los agregadores). */
const salidaEstandar = (level: string): TransportTargetOptions =>
  env.NODE_ENV === 'production'
    ? { target: 'pino/file', level, options: { destination: 1 } }
    : {
        target: 'pino-pretty',
        level,
        options: { colorize: true, translateTime: 'SYS:HH:MM:ss.l', ignore: 'pid,hostname' },
      };

const destinos = (nivel: string): TransportTargetOptions[] => [
  salidaEstandar(nivel),
  ...(env.LOG_TO_FILE ? [archivoRotativo('app', nivel), archivoRotativo('error', 'error')] : []),
];

const opciones: LoggerOptions = {
  level: nivelPorDefecto(),
  base: { servicio: 'sigfar-api', entorno: env.NODE_ENV },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: { paths: CAMPOS_REDACTADOS, censor: CENSURA },
  // Los errores se serializan con mensaje, tipo y pila: es lo que se busca al depurar.
  serializers: { err: pino.stdSerializers.err },
};

const crearLoggerBase = (): Logger => {
  if (env.NODE_ENV === 'test') return pino(opciones);
  return pino(opciones, pino.transport({ targets: destinos(opciones.level ?? 'info') }));
};

export const logger: Logger = crearLoggerBase();

/** Logger hijo con el modulo en cada linea: permite filtrar con `npm run logs -- --modulo auth`. */
export const loggerDe = (modulo: string): Logger => logger.child({ modulo });

/** Vacia el buffer a disco; llamarlo antes de salir del proceso para no perder las ultimas lineas. */
export const vaciarLogs = (): Promise<void> =>
  new Promise((resolve) => {
    logger.flush(() => resolve());
  });
