import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Request, RequestHandler, Response } from 'express';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import { CABECERA_ID_PETICION, RUTAS_SIN_LOG, UMBRAL_PETICION_LENTA_MS } from '../config/constantes.js';

const ID_VALIDO = /^[\w-]{8,64}$/;

/** Reusa el ID que envia el cliente (trazabilidad de punta a punta) o genera uno nuevo. */
const generarId = (req: IncomingMessage, res: ServerResponse): string => {
  const entrante = req.headers[CABECERA_ID_PETICION];
  const id = typeof entrante === 'string' && ID_VALIDO.test(entrante) ? entrante : randomUUID();
  res.setHeader('X-Request-Id', id);
  return id;
};

const duracionMs = (res: ServerResponse): number => {
  const inicio = (res as Response).locals?.inicioMs as number | undefined;
  return inicio === undefined ? 0 : Math.round(performance.now() - inicio);
};

/** Marca el inicio de la peticion para poder detectar las lentas. */
export const medirTiempo: RequestHandler = (_req, res, next) => {
  res.locals.inicioMs = performance.now();
  next();
};

/**
 * Una linea por peticion: metodo, ruta, estado, duracion, usuario y requestId.
 * Nivel segun el resultado: 5xx error, 4xx o lenta warn, el resto info.
 */
export const crearLogHttp = (logger: Logger): RequestHandler =>
  pinoHttp({
    logger,
    genReqId: generarId,
    autoLogging: { ignore: (req) => RUTAS_SIN_LOG.includes((req.url ?? '').split('?')[0] ?? '') },
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400 || duracionMs(res) >= UMBRAL_PETICION_LENTA_MS) return 'warn';
      return 'info';
    },
    customProps: (req, res) => {
      const sesion = (req as Request).sesion;
      const ms = duracionMs(res);
      return {
        modulo: 'http',
        duracionMs: ms,
        ...(ms >= UMBRAL_PETICION_LENTA_MS && { lenta: true }),
        ...(sesion && { usuarioId: sesion.usuario.id, rol: sesion.usuario.rol }),
      };
    },
    customSuccessMessage: (req, res) => `${req.method} ${req.url} ${res.statusCode}`,
    customErrorMessage: (req, res) => `${req.method} ${req.url} ${res.statusCode}`,
    // Solo lo necesario: sin cabeceras (ahi viajan tokens) ni cuerpos.
    serializers: {
      req: (req: { id: string; method: string; url: string; remoteAddress?: string }) => ({
        id: req.id,
        method: req.method,
        url: req.url,
        ip: req.remoteAddress,
      }),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    },
  });
