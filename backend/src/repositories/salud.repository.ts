import type { PrismaClient } from '@prisma/client';

/** Contrato para comprobar que la base responde (lo usa /api/health/ready). */
export interface SaludRepository {
  /** Lanza si la base no responde. */
  hacerPing(): Promise<void>;
}

export const crearSaludRepository = (db: PrismaClient): SaludRepository => ({
  hacerPing: async () => {
    await db.$queryRaw`SELECT 1`;
  },
});
