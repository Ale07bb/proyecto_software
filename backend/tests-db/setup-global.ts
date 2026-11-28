import 'dotenv/config';
import { execSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';

/**
 * Las pruebas contra PostgreSQL usan SU PROPIA base (`sigfar_test`), nunca la de desarrollo:
 * dejan lotes y movimientos que no se pueden borrar (el kardex y la bitacora son inmutables).
 * Se puede indicar otra con DATABASE_URL_TEST.
 */
export const urlDePruebas = (): string => {
  const base = process.env.DATABASE_URL_TEST ?? process.env.DATABASE_URL;
  if (!base) throw new Error('Defina DATABASE_URL en .env');
  const url = new URL(base);
  if (!process.env.DATABASE_URL_TEST) url.pathname = `/${url.pathname.slice(1).replace(/_dev$/, '')}_test`;
  if (!/^\/[a-z0-9_]+_test$/.test(url.pathname)) throw new Error(`La base de pruebas debe terminar en "_test" (se recibio ${url.pathname})`);
  return url.toString();
};

/** Crea la base de pruebas si no existe, aplica las migraciones y carga los datos semilla. */
export default async function setup(): Promise<void> {
  const url = new URL(urlDePruebas());
  const nombre = url.pathname.slice(1);
  const mantenimiento = new URL(url);
  mantenimiento.pathname = '/postgres';
  const cliente = new PrismaClient({ datasources: { db: { url: mantenimiento.toString() } } });
  try {
    const existe = await cliente.$queryRaw<unknown[]>`SELECT 1 FROM pg_database WHERE datname = ${nombre}`;
    if (existe.length === 0) await cliente.$executeRawUnsafe(`CREATE DATABASE "${nombre}"`);
  } finally {
    await cliente.$disconnect();
  }
  const env = { ...process.env, DATABASE_URL: url.toString() };
  execSync('npx prisma migrate deploy', { env, stdio: 'ignore' });
  execSync('npx tsx prisma/seed.ts', { env, stdio: 'ignore' });
}
