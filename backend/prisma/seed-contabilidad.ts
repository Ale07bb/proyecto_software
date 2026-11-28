import type { PrismaClient } from '@prisma/client';

export interface DefCuenta {
  codigo: string;
  nombre: string;
  nivel: number;
  tipo: 'ACTIVO' | 'PASIVO' | 'PATRIMONIO' | 'INGRESO' | 'GASTO';
  aceptaMovimiento: boolean;
  padreCodigo?: string;
}

export const PLAN_CUENTAS_BASE: DefCuenta[] = [
  // Nivel 1: Clases
  { codigo: '1', nombre: 'ACTIVO', nivel: 1, tipo: 'ACTIVO', aceptaMovimiento: false },
  { codigo: '2', nombre: 'PASIVO', nivel: 1, tipo: 'PASIVO', aceptaMovimiento: false },
  { codigo: '3', nombre: 'PATRIMONIO', nivel: 1, tipo: 'PATRIMONIO', aceptaMovimiento: false },
  { codigo: '4', nombre: 'INGRESOS', nivel: 1, tipo: 'INGRESO', aceptaMovimiento: false },
  { codigo: '5', nombre: 'COSTOS Y GASTOS', nivel: 1, tipo: 'GASTO', aceptaMovimiento: false },

  // Nivel 2: Grupos
  { codigo: '1.1', nombre: 'Activo Corriente', nivel: 2, tipo: 'ACTIVO', aceptaMovimiento: false, padreCodigo: '1' },
  { codigo: '1.2', nombre: 'Activo No Corriente', nivel: 2, tipo: 'ACTIVO', aceptaMovimiento: false, padreCodigo: '1' },
  { codigo: '2.1', nombre: 'Pasivo Corriente', nivel: 2, tipo: 'PASIVO', aceptaMovimiento: false, padreCodigo: '2' },
  { codigo: '2.2', nombre: 'Pasivo No Corriente', nivel: 2, tipo: 'PASIVO', aceptaMovimiento: false, padreCodigo: '2' },
  { codigo: '3.1', nombre: 'Patrimonio Neto', nivel: 2, tipo: 'PATRIMONIO', aceptaMovimiento: false, padreCodigo: '3' },
  { codigo: '4.1', nombre: 'Ingresos Operativos', nivel: 2, tipo: 'INGRESO', aceptaMovimiento: false, padreCodigo: '4' },
  { codigo: '5.1', nombre: 'Costos Operativos', nivel: 2, tipo: 'GASTO', aceptaMovimiento: false, padreCodigo: '5' },
  { codigo: '5.2', nombre: 'Gastos de Operación y Tributarios', nivel: 2, tipo: 'GASTO', aceptaMovimiento: false, padreCodigo: '5' },

  // Nivel 3: Subgrupos
  { codigo: '1.1.1', nombre: 'Disponibilidades', nivel: 3, tipo: 'ACTIVO', aceptaMovimiento: false, padreCodigo: '1.1' },
  { codigo: '1.1.2', nombre: 'Inversiones Temporarias', nivel: 3, tipo: 'ACTIVO', aceptaMovimiento: false, padreCodigo: '1.1' },
  { codigo: '1.1.3', nombre: 'Exigible Comercial y Fiscal', nivel: 3, tipo: 'ACTIVO', aceptaMovimiento: false, padreCodigo: '1.1' },
  { codigo: '1.1.4', nombre: 'Realizable (Inventarios)', nivel: 3, tipo: 'ACTIVO', aceptaMovimiento: false, padreCodigo: '1.1' },
  { codigo: '1.2.1', nombre: 'Activo Fijo (Bienes de Uso)', nivel: 3, tipo: 'ACTIVO', aceptaMovimiento: false, padreCodigo: '1.2' },
  { codigo: '2.1.1', nombre: 'Obligaciones Comerciales', nivel: 3, tipo: 'PASIVO', aceptaMovimiento: false, padreCodigo: '2.1' },
  { codigo: '2.1.2', nombre: 'Obligaciones Laborales y Sociales', nivel: 3, tipo: 'PASIVO', aceptaMovimiento: false, padreCodigo: '2.1' },
  { codigo: '2.1.3', nombre: 'Obligaciones Tributarias y Fiscales', nivel: 3, tipo: 'PASIVO', aceptaMovimiento: false, padreCodigo: '2.1' },
  { codigo: '3.1.1', nombre: 'Capital Social', nivel: 3, tipo: 'PATRIMONIO', aceptaMovimiento: false, padreCodigo: '3.1' },
  { codigo: '3.1.2', nombre: 'Resultados y Reservas', nivel: 3, tipo: 'PATRIMONIO', aceptaMovimiento: false, padreCodigo: '3.1' },
  { codigo: '4.1.1', nombre: 'Ventas de Mercaderías', nivel: 3, tipo: 'INGRESO', aceptaMovimiento: false, padreCodigo: '4.1' },
  { codigo: '5.1.1', nombre: 'Costo de Mercadería Vendida', nivel: 3, tipo: 'GASTO', aceptaMovimiento: false, padreCodigo: '5.1' },
  { codigo: '5.2.1', nombre: 'Gastos de Administración y Tributarios', nivel: 3, tipo: 'GASTO', aceptaMovimiento: false, padreCodigo: '5.2' },

  // Nivel 4: Cuentas Mayores
  { codigo: '1.1.1.0', nombre: 'Caja y Bancos', nivel: 4, tipo: 'ACTIVO', aceptaMovimiento: false, padreCodigo: '1.1.1' },
  { codigo: '1.1.3.0', nombre: 'Créditos Fiscales y Exigibles', nivel: 4, tipo: 'ACTIVO', aceptaMovimiento: false, padreCodigo: '1.1.3' },
  { codigo: '1.1.4.0', nombre: 'Inventario de Mercaderías', nivel: 4, tipo: 'ACTIVO', aceptaMovimiento: false, padreCodigo: '1.1.4' },
  { codigo: '1.2.1.0', nombre: 'Muebles, Equipos y Sistemas', nivel: 4, tipo: 'ACTIVO', aceptaMovimiento: false, padreCodigo: '1.2.1' },
  { codigo: '2.1.1.0', nombre: 'Proveedores Comerciales', nivel: 4, tipo: 'PASIVO', aceptaMovimiento: false, padreCodigo: '2.1.1' },
  { codigo: '2.1.3.0', nombre: 'Impuestos Fiscales por Pagar', nivel: 4, tipo: 'PASIVO', aceptaMovimiento: false, padreCodigo: '2.1.3' },
  { codigo: '3.1.1.0', nombre: 'Capital Integrado', nivel: 4, tipo: 'PATRIMONIO', aceptaMovimiento: false, padreCodigo: '3.1.1' },
  { codigo: '3.1.2.0', nombre: 'Resultados del Ejercicio', nivel: 4, tipo: 'PATRIMONIO', aceptaMovimiento: false, padreCodigo: '3.1.2' },
  { codigo: '4.1.1.0', nombre: 'Ingresos por Venta de Fármacos', nivel: 4, tipo: 'INGRESO', aceptaMovimiento: false, padreCodigo: '4.1.1' },
  { codigo: '5.1.1.0', nombre: 'Costo de Ventas Fármacos', nivel: 4, tipo: 'GASTO', aceptaMovimiento: false, padreCodigo: '5.1.1' },
  { codigo: '5.2.1.0', nombre: 'Impuestos y Cargas Fiscales', nivel: 4, tipo: 'GASTO', aceptaMovimiento: false, padreCodigo: '5.2.1' },

  // Nivel 5: Subcuentas Imputables (aceptaMovimiento = true, Ley 843)
  { codigo: '1.1.1.01', nombre: 'Caja Moneda Nacional', nivel: 5, tipo: 'ACTIVO', aceptaMovimiento: true, padreCodigo: '1.1.1.0' },
  { codigo: '1.1.1.02', nombre: 'Banco Moneda Nacional', nivel: 5, tipo: 'ACTIVO', aceptaMovimiento: true, padreCodigo: '1.1.1.0' },
  { codigo: '1.1.3.01', nombre: 'Cuentas por Cobrar Comerciales', nivel: 5, tipo: 'ACTIVO', aceptaMovimiento: true, padreCodigo: '1.1.3.0' },
  { codigo: '1.1.3.02', nombre: 'Crédito Fiscal IVA', nivel: 5, tipo: 'ACTIVO', aceptaMovimiento: true, padreCodigo: '1.1.3.0' },
  { codigo: '1.1.4.01', nombre: 'Inventario de Medicamentos', nivel: 5, tipo: 'ACTIVO', aceptaMovimiento: true, padreCodigo: '1.1.4.0' },
  { codigo: '1.2.1.01', nombre: 'Equipos de Computación y Sistemas', nivel: 5, tipo: 'ACTIVO', aceptaMovimiento: true, padreCodigo: '1.2.1.0' },
  { codigo: '1.2.1.02', nombre: 'Depreciación Acumulada Equipos de Computación', nivel: 5, tipo: 'ACTIVO', aceptaMovimiento: true, padreCodigo: '1.2.1.0' },
  { codigo: '2.1.1.01', nombre: 'Cuentas por Pagar Comerciales', nivel: 5, tipo: 'PASIVO', aceptaMovimiento: true, padreCodigo: '2.1.1.0' },
  { codigo: '2.1.3.01', nombre: 'Débito Fiscal IVA', nivel: 5, tipo: 'PASIVO', aceptaMovimiento: true, padreCodigo: '2.1.3.0' },
  { codigo: '2.1.3.02', nombre: 'Impuesto a las Transacciones por Pagar', nivel: 5, tipo: 'PASIVO', aceptaMovimiento: true, padreCodigo: '2.1.3.0' },
  { codigo: '3.1.1.01', nombre: 'Capital Social Aportado', nivel: 5, tipo: 'PATRIMONIO', aceptaMovimiento: true, padreCodigo: '3.1.1.0' },
  { codigo: '3.1.2.01', nombre: 'Resultados Acumulados', nivel: 5, tipo: 'PATRIMONIO', aceptaMovimiento: true, padreCodigo: '3.1.2.0' },
  { codigo: '4.1.1.01', nombre: 'Ventas de Medicamentos', nivel: 5, tipo: 'INGRESO', aceptaMovimiento: true, padreCodigo: '4.1.1.0' },
  { codigo: '5.1.1.01', nombre: 'Costo de Ventas', nivel: 5, tipo: 'GASTO', aceptaMovimiento: true, padreCodigo: '5.1.1.0' },
  { codigo: '5.2.1.05', nombre: 'Impuesto a las Transacciones', nivel: 5, tipo: 'GASTO', aceptaMovimiento: true, padreCodigo: '5.2.1.0' },
  { codigo: '5.2.1.06', nombre: 'Pérdida por Mermas y Caducidad de Fármacos', nivel: 5, tipo: 'GASTO', aceptaMovimiento: true, padreCodigo: '5.2.1.0' },
  { codigo: '5.2.1.07', nombre: 'Depreciación Equipos de Computación', nivel: 5, tipo: 'GASTO', aceptaMovimiento: true, padreCodigo: '5.2.1.0' },
];

async function sembrarPresupuestos(
  prisma: PrismaClient,
  gestionId: number,
  idsPorCodigo: Map<string, number>,
): Promise<void> {
  const lineas = [
    { codigo: '4.1.1.01', monto: 1000000.0 },
    { codigo: '5.1.1.01', monto: 600000.0 },
    { codigo: '5.2.1.05', monto: 30000.0 },
  ];
  for (const { codigo, monto } of lineas) {
    const cuentaId = idsPorCodigo.get(codigo);
    if (!cuentaId) continue;
    await prisma.presupuesto.upsert({
      where: { gestionId_cuentaId_periodo: { gestionId, cuentaId, periodo: '2026' } },
      update: { montoPresupuestado: monto },
      create: { gestionId, cuentaId, periodo: '2026', montoPresupuestado: monto },
    });
  }
}

async function sembrarAsientoApertura(
  prisma: PrismaClient,
  gestionId: number,
  idsPorCodigo: Map<string, number>,
): Promise<void> {
  const existeApertura = await prisma.asientoContable.findFirst({
    where: { gestionId, origen: 'APERTURA' },
  });
  if (existeApertura) return;

  const sucursal1 = await prisma.sucursal.findFirst({ orderBy: { id: 'asc' } });
  const cInventario = idsPorCodigo.get('1.1.4.01');
  const cCaja = idsPorCodigo.get('1.1.1.01');
  const cCapital = idsPorCodigo.get('3.1.1.01');
  if (!sucursal1 || !cInventario || !cCaja || !cCapital) return;

  await prisma.asientoContable.create({
    data: {
      sucursalId: sucursal1.id,
      gestionId,
      nroComprobante: 'CT-2026-000001',
      fechaContable: new Date('2026-01-02T08:00:00.000Z'),
      tipo: 'TRASPASO',
      origen: 'APERTURA',
      glosa: 'Asiento de Apertura Gestión 2026 - Inventario Inicial y Capital Social',
      totalDebe: 81172.28,
      totalHaber: 81172.28,
      detalles: {
        create: [
          { cuentaId: cInventario, debe: 31172.28, haber: 0, glosaLinea: 'Inventario inicial de medicamentos catalogo' },
          { cuentaId: cCaja, debe: 50000.0, haber: 0, glosaLinea: 'Aporte de capital de trabajo en efectivo' },
          { cuentaId: cCapital, debe: 0, haber: 81172.28, glosaLinea: 'Capital social aportado por socios' },
        ],
      },
    },
  });
}

export async function sembrarContabilidad(prisma: PrismaClient): Promise<{ cuentas: number; gestion: number }> {
  // 1. Gestion Contable 2026
  const gestion2026 = await prisma.gestionContable.upsert({
    where: { anio: 2026 },
    update: { estado: 'ABIERTA' },
    create: {
      anio: 2026,
      fechaInicio: new Date('2026-01-01T00:00:00.000Z'),
      fechaFin: new Date('2026-12-31T23:59:59.999Z'),
      estado: 'ABIERTA',
    },
  });

  // 2. Plan de cuentas en orden de nivel para resolver padres
  const idsPorCodigo = new Map<string, number>();
  let cuentasCreadas = 0;

  for (let n = 1; n <= 5; n++) {
    const cuentasNivel = PLAN_CUENTAS_BASE.filter((c) => c.nivel === n);
    for (const def of cuentasNivel) {
      const padreId = def.padreCodigo ? idsPorCodigo.get(def.padreCodigo) : null;
      const cuenta = await prisma.cuentaContable.upsert({
        where: { codigo: def.codigo },
        update: {
          nombre: def.nombre,
          nivel: def.nivel,
          tipo: def.tipo,
          padreId: padreId ?? undefined,
          aceptaMovimiento: def.aceptaMovimiento,
        },
        create: {
          codigo: def.codigo,
          nombre: def.nombre,
          nivel: def.nivel,
          tipo: def.tipo,
          padreId,
          aceptaMovimiento: def.aceptaMovimiento,
        },
      });
      idsPorCodigo.set(def.codigo, cuenta.id);
      cuentasCreadas++;
    }
  }

  // 3. Presupuesto anual de referencia para 2026
  await sembrarPresupuestos(prisma, gestion2026.id, idsPorCodigo);

  // 4. Asiento de Apertura para Gestion 2026 (idempotente)
  await sembrarAsientoApertura(prisma, gestion2026.id, idsPorCodigo);

  return { cuentas: cuentasCreadas, gestion: gestion2026.anio };
}
