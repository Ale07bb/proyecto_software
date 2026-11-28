import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

async function main() {
  const prisma = new PrismaClient();
  const password = process.env.SEED_ADMIN_PASSWORD || 'Cambiar#2026Dev';
  const passwordHash = await bcrypt.hash(password, 12);

  const calacoto = await prisma.sucursal.findFirstOrThrow({ where: { nombre: 'Calacoto' } });
  const rolBodega = await prisma.rol.findUniqueOrThrow({ where: { nombre: 'ENCARGADO_BODEGA' } });
  const rolAdminSuc = await prisma.rol.findUniqueOrThrow({ where: { nombre: 'ADMIN_SUCURSAL' } });

  const uBodega = await prisma.usuario.upsert({
    where: { email: 'bodega.calacoto@codenexus.test' },
    update: { passwordHash, sucursalId: calacoto.id, rolId: rolBodega.id },
    create: {
      email: 'bodega.calacoto@codenexus.test',
      nombre: 'Encargado Bodega Calacoto (dev)',
      rolId: rolBodega.id,
      sucursalId: calacoto.id,
      passwordHash,
    },
  });
  console.log('✔ Usuario bodega Calacoto sembrado:', uBodega.email, `(Sucursal ${uBodega.sucursalId})`);

  const uAdmin = await prisma.usuario.upsert({
    where: { email: 'admin.calacoto@codenexus.test' },
    update: { passwordHash, sucursalId: calacoto.id, rolId: rolAdminSuc.id },
    create: {
      email: 'admin.calacoto@codenexus.test',
      nombre: 'Administrador Sucursal Calacoto (dev)',
      rolId: rolAdminSuc.id,
      sucursalId: calacoto.id,
      passwordHash,
    },
  });
  console.log('✔ Usuario admin Calacoto sembrado:', uAdmin.email, `(Sucursal ${uAdmin.sucursalId})`);

  await prisma.$disconnect();
}

main().catch(console.error);
