import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import type { Logger } from 'pino';
import { env } from './config/env.js';
import { logger as loggerGlobal } from './config/logger.js';
import { crearLogHttp, medirTiempo } from './middlewares/logHttp.js';
import { crearApiRouter, type Servicios } from './routes/index.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';

/** Fabrica de la aplicacion Express (sin abrir el puerto): facilita las pruebas de integracion. */
export const crearApp = (servicios: Servicios, logger: Logger = loggerGlobal) => {
  const app = express();
  app.disable('x-powered-by');
  app.use(medirTiempo);
  app.use(crearLogHttp(logger)); // primero: asi el requestId existe en todo lo que sigue, incluso en los rechazos de CORS o helmet
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
      exposedHeaders: ['X-Archivo-Local', 'Content-Disposition'],
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', crearApiRouter(servicios));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
};
