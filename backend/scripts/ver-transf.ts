import { PrismaClient } from '@prisma/client';

async function main() {
  const prisma = new PrismaClient();
  const transf = await prisma.transferencia.findMany({
    orderBy: { id: 'desc' },
    take: 5,
    include: { items: true },
  });
  console.log('Ultimas transferencias:', transf);
  await prisma.$disconnect();
}

main().catch(console.error);
