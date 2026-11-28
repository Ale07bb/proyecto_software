import type { ErrorRequestHandler, Request, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../shared/errors.js';
import { logger } from '../config/logger.js';

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ codigo: 'RUTA_NO_ENCONTRADA', mensaje: `No existe ${req.method} ${req.originalUrl}`, idPeticion: idDe(req) });
};

/** El requestId es el "codigo de soporte": el usuario lo reporta y se busca en los logs con `npm run logs -- --id <codigo>`. */
const idDe = (req: Request): string | undefined => (req.id === undefined ? undefined : String(req.id));
const logDe = (req: Request) => req.log ?? logger;

// Formato unico de error: { codigo, mensaje, detalle?, idPeticion }
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const idPeticion = idDe(req);
  if (err instanceof ZodError) {
    const flatten = err.flatten();
    const primeros = Object.entries(flatten.fieldErrors)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : ''}`)
      .join('; ');
    const mensaje = primeros ? `Validación fallida: ${primeros}` : 'Datos invalidos';
    logDe(req).warn({ modulo: 'validacion', campos: Object.keys(flatten.fieldErrors) }, mensaje);
    res.status(400).json({ codigo: 'VALIDACION', mensaje, detalle: flatten, idPeticion });
    return;
  }
  if (err instanceof AppError) {
    const nivel = err.status >= 500 ? 'error' : 'warn';
    logDe(req)[nivel]({ modulo: 'negocio', codigo: err.codigo, estado: err.status }, err.message);
    res.status(err.status).json({ codigo: err.codigo, mensaje: err.message, detalle: err.detalle, idPeticion });
    return;
  }
  // Error inesperado: se registra con la pila completa; al usuario solo se le da el codigo de soporte.
  logDe(req).error({ err, modulo: 'errorHandler', metodo: req.method, ruta: req.originalUrl }, 'Error no controlado');
  res.status(500).json({ codigo: 'ERROR_INTERNO', mensaje: 'Error interno del servidor', idPeticion });
};
