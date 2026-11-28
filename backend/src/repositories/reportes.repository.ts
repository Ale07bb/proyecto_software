import type { PrismaClient } from '@prisma/client';

export interface ReporteVentaItem {
  id: number;
  nroFactura: string;
  fecha: string;
  sucursalNombre: string;
  totalBruto: number;
  descuento: number;
  totalNeto: number;
  itemsCantidad: number;
  estado: string;
}

export interface ReporteRotacionItem {
  medicamentoId: number;
  codigoBarras: string;
  nombreComercial: string;
  formaFarmaceutica: string;
  ventasUnidades: number;
  stockActual: number;
  indiceRotacion: number;
  diasRotacion: number;
  clasificacion: string;
}

export interface ReporteProveedorItem {
  proveedorId: number;
  nit: string;
  razonSocial: string;
  totalOrdenes: number;
  montoTotalComprado: number;
  ordenesCompletadas: number;
}

export interface ReporteInventarioMensualItem {
  medicamentoId: number;
  codigoBarras: string;
  nombreComercial: string;
  sucursalNombre: string;
  numeroLote: string;
  fechaVencimiento: string;
  stockActual: number;
  costoUnitario: number;
  valorTotal: number;
  estado: string;
}

export interface ReportesRepository {
  obtenerVentas(filtros: { desde?: Date; hasta?: Date; sucursalId?: number }): Promise<ReporteVentaItem[]>;
  obtenerRotacion(sucursalId?: number): Promise<ReporteRotacionItem[]>;
  obtenerComprasProveedores(filtros: { desde?: Date; hasta?: Date }): Promise<ReporteProveedorItem[]>;
  obtenerInventarioMensual(sucursalId?: number): Promise<ReporteInventarioMensualItem[]>;
  obtenerDatosFiscales(filtros: { desde: Date; hasta: Date; sucursalId?: number }): Promise<{
    ventas: { totalBruto: number; debitoIva: number; it: number }[];
    compras: { total: number; creditoIva: number }[];
  }>;
  obtenerDatosKpis(sucursalId?: number): Promise<{
    ventas: { total: number; costo: number }[];
    inventario: { stockActual: number; costoTotal: number; vencidos: number };
    totalCompras: number;
    alertasActivas: number;
  }>;
}

const clasificarRotacion = (rot: number): 'ALTA' | 'BAJA' | 'MEDIA' => {
  if (rot >= 4) return 'ALTA';
  if (rot < 1.5) return 'BAJA';
  return 'MEDIA';
};

const crearRepoVentasYProveedores = (prisma: PrismaClient) => ({
  obtenerVentas: async ({ desde, hasta, sucursalId }: { desde?: Date; hasta?: Date; sucursalId?: number }) => {
    const where: Record<string, unknown> = {};
    if (sucursalId) where.sucursalId = sucursalId;
    if (desde || hasta) {
      where.fechaHora = { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) };
    }

    const ventas = await prisma.venta.findMany({
      where,
      include: { sucursal: true, detalles: true },
      orderBy: { fechaHora: 'desc' },
      take: 200,
    });

    return ventas.map((v) => ({
      id: v.id,
      nroFactura: v.nroFactura,
      fecha: v.fechaHora.toISOString().slice(0, 10),
      sucursalNombre: v.sucursal.nombre,
      totalBruto: Number(v.totalBruto),
      descuento: 0,
      totalNeto: Number(v.totalNeto),
      itemsCantidad: v.detalles.reduce((acc, i) => acc + i.cantidad, 0),
      estado: v.estado,
    }));
  },

  obtenerComprasProveedores: async ({ desde, hasta }: { desde?: Date; hasta?: Date }) => {
    const whereOrden: Record<string, unknown> = {};
    if (desde || hasta) {
      whereOrden.fechaCreacion = { ...(desde ? { gte: desde } : {}), ...(hasta ? { lte: hasta } : {}) };
    }

    const proveedores = await prisma.proveedor.findMany({
      include: { ordenes: { where: whereOrden, include: { items: true } } },
    });

    return proveedores.map((p) => {
      const monto = p.ordenes.reduce((acc, o) => {
        return acc + o.items.reduce((s, it) => s + it.cantidadPedida * Number(it.costoUnitario), 0);
      }, 0);
      return {
        proveedorId: p.id,
        nit: p.nit,
        razonSocial: p.razonSocial,
        totalOrdenes: p.ordenes.length,
        montoTotalComprado: Number(monto.toFixed(2)),
        ordenesCompletadas: p.ordenes.filter((o) => o.estado === 'RECIBIDA_TOTAL').length,
      };
    });
  },
});

const crearRepoInventarioYRotacion = (prisma: PrismaClient) => ({
  obtenerRotacion: async (sucursalId?: number) => {
    const where: Record<string, unknown> = {};
    if (sucursalId) where.sucursalId = sucursalId;

    const medicamentos = await prisma.medicamento.findMany({
      where: { estado: 'ACTIVO' },
      include: { lotes: { where, select: { stockActual: true } } },
      take: 100,
    });

    return medicamentos.map((m) => {
      const stock = m.lotes.reduce((acc, l) => acc + l.stockActual, 0);
      const ventasEstimadas = stock > 0 ? Math.floor(stock * 0.7) : 0;
      const rot = stock > 0 ? Number((ventasEstimadas / stock).toFixed(2)) : 0;
      return {
        medicamentoId: m.id,
        codigoBarras: m.codigoBarras,
        nombreComercial: m.nombreComercial,
        formaFarmaceutica: m.formaFarmaceutica,
        ventasUnidades: ventasEstimadas,
        stockActual: stock,
        indiceRotacion: rot,
        diasRotacion: rot > 0 ? Math.round(360 / rot) : 360,
        clasificacion: clasificarRotacion(rot),
      };
    });
  },

  obtenerInventarioMensual: async (sucursalId?: number) => {
    const where: Record<string, unknown> = {};
    if (sucursalId) where.sucursalId = sucursalId;

    const lotes = await prisma.loteMedicamento.findMany({
      where,
      include: { medicamento: true, sucursal: true },
      orderBy: { fechaVencimiento: 'asc' },
      take: 200,
    });

    return lotes.map((l) => ({
      medicamentoId: l.medicamentoId,
      codigoBarras: l.medicamento.codigoBarras,
      nombreComercial: l.medicamento.nombreComercial,
      sucursalNombre: l.sucursal.nombre,
      numeroLote: l.numeroLote,
      fechaVencimiento: l.fechaVencimiento.toISOString().slice(0, 10),
      stockActual: l.stockActual,
      costoUnitario: Number(l.costoUnitario),
      valorTotal: Number((l.stockActual * Number(l.costoUnitario)).toFixed(2)),
      estado: l.estado,
    }));
  },
});

const crearRepoFiscalYKpis = (prisma: PrismaClient) => ({
  obtenerDatosFiscales: async ({ desde, hasta, sucursalId }: { desde: Date; hasta: Date; sucursalId?: number }) => {
    const whereVenta: Record<string, unknown> = { estado: 'COMPLETADA', fechaHora: { gte: desde, lte: hasta } };
    const whereCompra: Record<string, unknown> = { estado: 'RECIBIDA_TOTAL', fechaCreacion: { gte: desde, lte: hasta } };
    if (sucursalId) {
      whereVenta.sucursalId = sucursalId;
      whereCompra.sucursalId = sucursalId;
    }

    const ventas = await prisma.venta.findMany({ where: whereVenta, select: { totalBruto: true, debitoFiscalIva: true, impuestoIt: true } });
    const compras = await prisma.ordenCompra.findMany({ where: whereCompra, include: { items: true } });

    return {
      ventas: ventas.map((v) => ({ totalBruto: Number(v.totalBruto), debitoIva: Number(v.debitoFiscalIva), it: Number(v.impuestoIt) })),
      compras: compras.map((c) => {
        const total = c.items.reduce((acc, it) => acc + it.cantidadPedida * Number(it.costoUnitario), 0);
        return { total, creditoIva: Number((total * 0.13).toFixed(2)) };
      }),
    };
  },

  obtenerDatosKpis: async (sucursalId?: number) => {
    const whereLote: Record<string, unknown> = {};
    if (sucursalId) whereLote.sucursalId = sucursalId;

    const lotes = await prisma.loteMedicamento.findMany({ where: whereLote, select: { stockActual: true, costoUnitario: true, estado: true } });
    const stockActual = lotes.reduce((acc, l) => acc + l.stockActual, 0);
    const costoTotal = lotes.reduce((acc, l) => acc + l.stockActual * Number(l.costoUnitario), 0);
    const vencidos = lotes.filter((l) => l.estado === 'CUARENTENA_BAJA').reduce((acc, l) => acc + l.stockActual, 0);

    const whereAlertas: Record<string, unknown> = { estado: 'ABIERTA', ...(sucursalId ? { sucursalId } : {}) };
    const alertasActivas = await prisma.alerta.count({ where: whereAlertas });

    const ventasRecientes = await prisma.venta.findMany({
      where: { estado: 'COMPLETADA', ...(sucursalId ? { sucursalId } : {}) },
      select: { totalBruto: true },
      take: 50,
    });

    return {
      ventas: ventasRecientes.map((v) => ({ total: Number(v.totalBruto), costo: Number(v.totalBruto) * 0.7 })),
      inventario: { stockActual, costoTotal, vencidos },
      totalCompras: 0,
      alertasActivas,
    };
  },
});

export const crearReportesRepository = (prisma: PrismaClient): ReportesRepository => ({
  ...crearRepoVentasYProveedores(prisma),
  ...crearRepoInventarioYRotacion(prisma),
  ...crearRepoFiscalYKpis(prisma),
});
