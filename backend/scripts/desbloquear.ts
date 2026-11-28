import 'dotenv/config';
import { prisma } from '../src/database/prisma.js';

async function main(): Promise<void> {
  const r = await prisma.usuario.updateMany({
    data: { intentosFallidos: 0, bloqueadoHasta: null },
  });
  console.log(`\n🔓 Se han desbloqueado ${r.count} usuarios exitosamente.`);
}

void main()
  .catch((e: unknown) => {
    console.error('Error al desbloquear:', e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
