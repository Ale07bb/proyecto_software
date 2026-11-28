import { PrismaClient } from '@prisma/client';
import { UMBRAL_CONSULTA_LENTA_MS } from '../config/constantes.js';
import { loggerDe } from '../config/logger.js';

const log = loggerDe('prisma');

// Patron Singleton: una sola instancia del cliente (y de su pool de conexiones) en todo el proceso.
// Solo los repositories importan este modulo.
export const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'event', level: 'warn' },
    { emit: 'event', level: 'error' },
  ],
});

// Nunca se registran los parametros de la consulta (pueden contener datos personales o hashes).
prisma.$on('query', (e) => {
  const consulta = e.query.length > 500 ? `${e.query.slice(0, 500)}...` : e.query;
  if (e.duration >= UMBRAL_CONSULTA_LENTA_MS) log.warn({ duracionMs: e.duration, consulta }, 'Consulta lenta');
  else log.trace({ duracionMs: e.duration, consulta }, 'Consulta');
});
prisma.$on('warn', (e) => log.warn({ objetivo: e.target }, e.message));
prisma.$on('error', (e) => log.error({ objetivo: e.target }, e.message));
