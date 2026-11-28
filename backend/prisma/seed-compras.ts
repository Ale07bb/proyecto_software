/* Proveedores de desarrollo (lote A4). NIT ficticios: 10 digitos. Se pueden ejecutar varias veces sin duplicar. */
import type { PrismaClient } from '@prisma/client';

const PROVEEDORES = [
  { nit: '1020304050', razonSocial: 'Drogueria Inti S.A.', contactoNombre: 'Marcela Rojas', telefono: '33411001', email: 'ventas@inti.test' },
  { nit: '1020304060', razonSocial: 'Laboratorios Bago de Bolivia S.A.', contactoNombre: 'Ricardo Tapia', telefono: '22411002', email: 'pedidos@bago.test' },
  { nit: '1020304070', razonSocial: 'Distribuidora Lafar Ltda.', contactoNombre: 'Silvia Camacho', telefono: '33411003', email: 'comercial@lafar.test' },
  { nit: '1020304080', razonSocial: 'Importadora Vita S.R.L.', contactoNombre: 'Daniel Flores', telefono: '64411004', email: 'compras@vita.test' },
];

export const sembrarProveedores = async (prisma: PrismaClient): Promise<number> => {
  let nuevos = 0;
  for (const p of PROVEEDORES) {
    if (await prisma.proveedor.findUnique({ where: { nit: p.nit } })) continue;
    await prisma.proveedor.create({ data: p });
    nuevos++;
  }
  return nuevos;
};
