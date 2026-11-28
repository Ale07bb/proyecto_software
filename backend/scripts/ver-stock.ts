import { PrismaClient } from '@prisma/client';

async function main() {
  const prisma = new PrismaClient();
  const lotes = await prisma.loteMedicamento.findMany({
    where: { stockActual: { gt: 0 } },
    include: { medicamento: true, sucursal: true },
    take: 10,
  });
  for (const l of lotes) {
    console.log(`Sucursal ${l.sucursal.id} (${l.sucursal.nombre}) tiene ${l.stockActual}u de Med ${l.medicamento.id} (${l.medicamento.nombreComercial})`);
  }
  await prisma.$disconnect();
}

main().catch(console.error);
