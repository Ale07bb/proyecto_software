import type { Prisma, PrismaClient } from '@prisma/client';
import { AppError, ConflictError } from '../shared/errors.js';
import { aFechaIso, type FechaIso } from '../shared/fechas.js';
import type { Tx } from './inventario.repository.js';

export interface LineaVentaDTO {
  id: number;
  loteId: number;
  numeroLote: string;
  fechaVencimiento: FechaIso;
  medicamentoId: number;
  medicamentoNombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  /** Costo con que entro el lote: base del costo de ventas. */
  costoUnitario: number;
}

export interface VentaDTO {
  id: number;
  nroFactura: string;
  sucursalId: number;
  sucursalNombre: string;
  usuarioId: number;
  usuarioNombre: string;
  fechaHora: Date;
  estado: string;
  totalBruto: number;
  iva: number;
  it: number;
  totalNeto: number;
  motivoAnulacion: string | null;
  fechaAnulacion: Date | null;
  lineas: LineaVentaDTO[];
}

export interface NuevaVenta {
  usuarioId: number;
  sucursalId: number;
  fecha: Date;
  totalBruto: number;
  iva: number;
  it: number;
  totalNeto: number;
  lineas: { loteId: number; cantidad: number; precioUnitario: number; subtotal: number }[];
}

export interface FiltroVentas {
  sucursalId?: number;
  estado?: string;
  limite: number;
}

export interface VentaRepository {
  /** Una sola transaccion: descuenta cada lote (con guarda de stock), escribe kardex, la venta y su detalle. */
  crear(venta: NuevaVenta): Promise<VentaDTO>;
  buscarPorId(id: number): Promise<VentaDTO | null>;
  /** Las mas recientes primero. */
  listar(filtro: FiltroVentas): Promise<VentaDTO[]>;
  /** COMPLETADA -> ANULADA: repone cada lote de origen y escribe kardex. Falla con conflicto si ya estaba anulada. */
  anular(id: number, datos: { usuarioId: number; motivo: string; fecha: Date }): Promise<VentaDTO>;
}

const INCLUDE = {
  sucursal: true,
  usuario: true,
  detalles: { include: { lote: { include: { medicamento: true } } }, orderBy: { id: 'asc' } },
} satisfies Prisma.VentaInclude;

type Fila = Prisma.VentaGetPayload<{ include: typeof INCLUDE }>;

const aDTO = (v: Fila): VentaDTO => ({
  id: v.id,
  nroFactura: v.nroFactura,
  sucursalId: v.sucursalId,
  sucursalNombre: v.sucursal.nombre,
  usuarioId: v.usuarioId,
  usuarioNombre: v.usuario.nombre,
  fechaHora: v.fechaHora,
  estado: v.estado,
  totalBruto: Number(v.totalBruto),
  iva: Number(v.debitoFiscalIva),
  it: Number(v.impuestoIt),
  totalNeto: Number(v.totalNeto),
  motivoAnulacion: v.motivoAnulacion,
  fechaAnulacion: v.fechaAnulacion,
  lineas: v.detalles.map((d) => ({
    id: d.id,
    loteId: d.loteId,
    numeroLote: d.lote.numeroLote,
    fechaVencimiento: aFechaIso(d.lote.fechaVencimiento),
    medicamentoId: d.lote.medicamentoId,
    medicamentoNombre: d.lote.medicamento.nombreComercial,
    cantidad: d.cantidad,
    precioUnitario: Number(d.precioUnitario),
    subtotal: Number(d.subtotal),
    costoUnitario: Number(d.lote.costoUnitario),
  })),
});

const cargar = async (db: Tx | PrismaClient, id: number) => aDTO(await db.venta.findUniqueOrThrow({ where: { id }, include: INCLUDE }));

type LineaNueva = NuevaVenta['lineas'][number];

/** Descuenta el lote solo si sigue vigente y le alcanza el stock: dos ventas del ultimo stock no pueden pasar las dos. */
const descontar = async (tx: Tx, v: NuevaVenta, nroFactura: string, l: LineaNueva) => {
  const { count } = await tx.loteMedicamento.updateMany({
    where: { id: l.loteId, estado: 'VIGENTE', stockActual: { gte: l.cantidad } },
    data: { stockActual: { decrement: l.cantidad } },
  });
  if (count === 0) throw new AppError(409, 'STOCK_INSUFICIENTE', 'El stock cambio mientras se cobraba; vuelva a intentarlo', { loteId: l.loteId });
  const lote = await tx.loteMedicamento.findUniqueOrThrow({ where: { id: l.loteId } });
  await tx.movimientoInventario.create({
    data: { loteId: l.loteId, sucursalId: v.sucursalId, usuarioId: v.usuarioId, tipo: 'SALIDA_VENTA', cantidad: -l.cantidad, stockResultante: lote.stockActual, referencia: nroFactura },
  });
};

const crearEnTransaccion = async (tx: Tx, v: NuevaVenta) => {
  // El numero de factura se deriva del id, que recien existe al insertar: se crea con uno provisional y se corrige en la misma transaccion.
  const creada = await tx.venta.create({
    data: {
      usuarioId: v.usuarioId, sucursalId: v.sucursalId, nroFactura: `P-${crypto.randomUUID().replaceAll("-", "").slice(0, 20)}`, fechaHora: v.fecha,
      totalBruto: v.totalBruto, debitoFiscalIva: v.iva, impuestoIt: v.it, totalNeto: v.totalNeto,
      detalles: { create: v.lineas },
    },
  });
  const nroFactura = `F-${v.fecha.getUTCFullYear()}-${String(creada.id).padStart(6, '0')}`;
  await tx.venta.update({ where: { id: creada.id }, data: { nroFactura } });
  for (const l of v.lineas) await descontar(tx, v, nroFactura, l);
  const ventaDTO = await cargar(tx, creada.id);

  // CRIT-02: Registrar en el Outbox transaccional atomico dentro de tx
  const costoVentas = Math.round(ventaDTO.lineas.reduce((acc, l) => acc + l.cantidad * l.costoUnitario * 100, 0)) / 100;
  await tx.eventoContablePendiente.create({
    data: {
      tipoEvento: 'venta.confirmada',
      origenId: `venta:${ventaDTO.id}`,
      sucursalId: ventaDTO.sucursalId,
      payload: {
        ventaId: ventaDTO.id,
        nroFactura: ventaDTO.nroFactura,
        sucursalId: ventaDTO.sucursalId,
        fecha: v.fecha.toISOString(),
        totalBruto: ventaDTO.totalBruto,
        iva: ventaDTO.iva,
        it: ventaDTO.it,
        totalNeto: ventaDTO.totalNeto,
        costoVentas,
      },
      estado: 'PENDIENTE',
    },
  });

  return ventaDTO;
};

type DatosAnulacion = { usuarioId: number; motivo: string; fecha: Date };

const anularEnTransaccion = async (tx: Tx, id: number, a: DatosAnulacion) => {
  const { count } = await tx.venta.updateMany({
    where: { id, estado: 'COMPLETADA' },
    data: { estado: 'ANULADA', motivoAnulacion: a.motivo, anuladaPor: a.usuarioId, fechaAnulacion: a.fecha },
  });
  if (count === 0) throw ConflictError('La venta ya esta anulada');
  const venta = await tx.venta.findUniqueOrThrow({ where: { id }, include: { detalles: true } });
  for (const d of venta.detalles) {
    // Vuelve al lote de origen aunque ya este en cuarentena: la unidad es la misma.
    const lote = await tx.loteMedicamento.update({ where: { id: d.loteId }, data: { stockActual: { increment: d.cantidad } } });
    await tx.movimientoInventario.create({
      data: { loteId: d.loteId, sucursalId: venta.sucursalId, usuarioId: a.usuarioId, tipo: 'ANULACION_VENTA', cantidad: d.cantidad, stockResultante: lote.stockActual, referencia: venta.nroFactura, motivo: a.motivo },
    });
  }
  const anuladaDTO = await cargar(tx, id);

  // CRIT-02: Registrar en el Outbox transaccional atomico dentro de tx
  const costoVentas = Math.round(anuladaDTO.lineas.reduce((acc, l) => acc + l.cantidad * l.costoUnitario * 100, 0)) / 100;
  await tx.eventoContablePendiente.create({
    data: {
      tipoEvento: 'venta.anulada',
      origenId: `anulacion:${anuladaDTO.id}`,
      sucursalId: anuladaDTO.sucursalId,
      payload: {
        ventaId: anuladaDTO.id,
        nroFactura: anuladaDTO.nroFactura,
        sucursalId: anuladaDTO.sucursalId,
        fecha: a.fecha.toISOString(),
        totalBruto: anuladaDTO.totalBruto,
        iva: anuladaDTO.iva,
        it: anuladaDTO.it,
        totalNeto: anuladaDTO.totalNeto,
        costoVentas,
      },
      estado: 'PENDIENTE',
    },
  });

  return anuladaDTO;
};

export const crearVentaRepository = (db: PrismaClient): VentaRepository => ({
  crear: (venta) => db.$transaction((tx) => crearEnTransaccion(tx, venta)),
  buscarPorId: async (id) => {
    const fila = await db.venta.findUnique({ where: { id }, include: INCLUDE });
    return fila && aDTO(fila);
  },
  listar: async ({ sucursalId, estado, limite }) => {
    const filas = await db.venta.findMany({
      where: { ...(sucursalId !== undefined && { sucursalId }), ...(estado && { estado }) },
      include: INCLUDE, orderBy: { id: 'desc' }, take: limite,
    });
    return filas.map(aDTO);
  },
  anular: (id, datos) => db.$transaction((tx) => anularEnTransaccion(tx, id, datos)),
});
