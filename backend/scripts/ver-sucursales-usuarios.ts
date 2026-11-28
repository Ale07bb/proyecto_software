import { PrismaClient } from '@prisma/client';

async function main() {
  const prisma = new PrismaClient();
  const sucursales = await prisma.sucursal.findMany({ select: { id: true, nombre: true } });
  for (const s of sucursales) {
    const lotes = await prisma.loteMedicamento.findMany({
      where: { sucursalId: s.id, stockActual: { gt: 0 } },
      include: { medicamento: true },
    });
    console.log(`Sucursal ${s.id} (${s.nombre}): ${lotes.length} lotes con stock`);
    for (const l of lotes.slice(0, 3)) {
      console.log(`  - ${l.medicamento.nombreComercial}: ${l.stockActual}u (Lote ${l.numeroLote})`);
    }
  }
  await prisma.$disconnect();
}

main().catch(console.error);
