/* Datos iniciales de desarrollo: 6 sucursales (Parte 2 del informe de IS), 6 roles y un administrador. */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { NOMBRES_ROL, PERMISOS_POR_ROL } from '../src/shared/permisos.js';
import { passwordSchema } from '../src/shared/password.js';
import { sembrarCatalogo } from './seed-catalogo.js';
import { sembrarProveedores } from './seed-compras.js';
import { sembrarContabilidad } from './seed-contabilidad.js';

const prisma = new PrismaClient();

const sucursales = [
  { nombre: 'Equipetrol', ciudad: 'Santa Cruz de la Sierra', direccion: 'Av. San Martin, Equipetrol', telefono: '33000001' },
  { nombre: 'Centro', ciudad: 'Santa Cruz de la Sierra', direccion: 'Calle Libertad, Centro', telefono: '33000002' },
  { nombre: 'Plan 3000', ciudad: 'Santa Cruz de la Sierra', direccion: 'Av. Che Guevara, Plan 3000', telefono: '33000003' },
  { nombre: 'Calacoto', ciudad: 'La Paz', direccion: 'Calle 21, Calacoto', telefono: '22000001' },
  { nombre: 'San Pedro', ciudad: 'La Paz', direccion: 'Av. Camacho, San Pedro', telefono: '22000002' },
  { nombre: 'Plaza 25 de Mayo', ciudad: 'Sucre', direccion: 'Plaza 25 de Mayo', telefono: '64000001' },
];

const descripciones: Record<string, string> = {
  ADMINISTRADOR: 'Administracion total del sistema',
  ADMIN_SUCURSAL: 'Administrador de sucursal',
  AUXILIAR_FARMACIA: 'Dispensacion y ventas en mostrador',
  ENCARGADO_BODEGA: 'Recepcion, bodega y despacho de transferencias',
  RESP_COMPRAS: 'Proveedores y ordenes de compra',
  CONTADOR: 'Contabilidad y estados financieros',
};

async function main() {
  for (const s of sucursales) {
    const existe = await prisma.sucursal.findFirst({ where: { nombre: s.nombre, ciudad: s.ciudad } });
    if (!existe) await prisma.sucursal.create({ data: s });
  }
  for (const nombre of NOMBRES_ROL) {
    const permisos = JSON.stringify(PERMISOS_POR_ROL[nombre]);
    await prisma.rol.upsert({
      where: { nombre },
      update: { permisos },
      create: { nombre, descripcion: descripciones[nombre]!, permisos },
    });
  }
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password) throw new Error('Defina SEED_ADMIN_PASSWORD en .env');
  // La clave de los usuarios de desarrollo tambien debe cumplir la politica de contrasenas robustas.
  if (!passwordSchema.safeParse(password).success) throw new Error('SEED_ADMIN_PASSWORD no cumple la politica de contrasenas (¿falta ponerla entre comillas?)');
  const passwordHash = await bcrypt.hash(password, 12);
  const sucursal = await prisma.sucursal.findFirstOrThrow({ orderBy: { id: 'asc' } });
  // Un usuario de desarrollo por rol (todos con la misma clave de .env). SOLO PARA DESARROLLO.
  for (const nombre of NOMBRES_ROL) {
    const rol = await prisma.rol.findUniqueOrThrow({ where: { nombre } });
    const email = `${nombre.toLowerCase().replace(/_/g, '.')}@codenexus.test`;
    await prisma.usuario.upsert({
      where: { email },
      update: { passwordHash }, // el seed de desarrollo siempre deja la clave vigente de .env
      create: { email, nombre: `Usuario ${nombre} (dev)`, rolId: rol.id, sucursalId: sucursal.id, passwordHash },
    });
  }
  // Segundo nodo logistico en Calacoto (La Paz) para demostracion multitienda 1-a-1
  const calacoto = await prisma.sucursal.findFirst({ where: { nombre: 'Calacoto' } });
  const rolBodega = await prisma.rol.findUnique({ where: { nombre: 'ENCARGADO_BODEGA' } });
  const rolAdminSuc = await prisma.rol.findUnique({ where: { nombre: 'ADMIN_SUCURSAL' } });
  if (calacoto && rolBodega && rolAdminSuc) {
    await prisma.usuario.upsert({
      where: { email: 'bodega.calacoto@codenexus.test' },
      update: { passwordHash, sucursalId: calacoto.id, rolId: rolBodega.id },
      create: { email: 'bodega.calacoto@codenexus.test', nombre: 'Encargado Bodega Calacoto (dev)', rolId: rolBodega.id, sucursalId: calacoto.id, passwordHash },
    });
    await prisma.usuario.upsert({
      where: { email: 'admin.calacoto@codenexus.test' },
      update: { passwordHash, sucursalId: calacoto.id, rolId: rolAdminSuc.id },
      create: { email: 'admin.calacoto@codenexus.test', nombre: 'Administrador Sucursal Calacoto (dev)', rolId: rolAdminSuc.id, sucursalId: calacoto.id, passwordHash },
    });
  }
  const medicamentos = await sembrarCatalogo(prisma);
  const proveedores = await sembrarProveedores(prisma);
  const contabilidad = await sembrarContabilidad(prisma);
  console.log(`Seed completado (${medicamentos} medicamentos, ${proveedores} proveedores y ${contabilidad.cuentas} cuentas contables).`);
}

main().finally(() => prisma.$disconnect());
