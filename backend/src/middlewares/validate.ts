import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';

type Origen = 'body' | 'query' | 'params';

/** Valida con un esquema Zod y reemplaza el origen por el dato ya parseado. Los errores llegan al errorHandler. */
export const validate =
  (schema: ZodTypeAny, origen: Origen = 'body'): RequestHandler =>
  (req, _res, next) => {
    const resultado = schema.safeParse(req[origen]);
    if (!resultado.success) return next(resultado.error);
    Object.defineProperty(req, origen, { value: resultado.data, writable: true, configurable: true });
    next();
  };
