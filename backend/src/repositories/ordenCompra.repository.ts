import type { Prisma, PrismaClient } from '@prisma/client';
import { ConflictError } from '../shared/errors.js';
import { ingresarEnTransaccion, type IngresoLote, type Tx } from './inventario.repository.js';

export interface ItemOrdenDTO {
  id: number;
  medicamentoId: number;
  medicamentoNombre: string;
  codigoBarras: string;
  precioVentaBase: number;
  cantidadPedida: number;
  cantidadRecibida: number;
  costoUnitario: number;
}

export interface OrdenCompraDTO {
  id: number;
  estado: string;
  proveedorId: number;
  proveedorNombre: string;
  sucursalId: number;
  sucursalNombre: string;
  creadorId: number;
  observacion: string | null;
  fechaCreacion: Date;
  fechaCierre: Date | null;
  items: ItemOrdenDTO[];
}

export interface FiltroOrden {
  estado?: string;
  proveedorId?: number;
  sucursalId?: number;
}

export interface NuevaOrden {
  proveedorId: number;
  sucursalId: number;
  creadorId: number;
  observacion?: string | null;
  items: { medicamentoId: number; cantidad: number; costoUnitario: number }[];
}

/** Lo que llego en una recepcion: el ingreso al inventario de cada linea y a que linea de la orden corresponde. */
export interface RecepcionOrden {
  fecha: Date;
  lineas: { detalleId: number; ingreso: IngresoLote }[];
}

export interface PendienteEnCamino {
  sucursalId: number;
  medicamentoId: number;
  cantidad: number;
}

export interface UltimaCompra {
  medicamentoId: number;
  proveedorId: number;
  proveedorNombre: string;
  costoUnitario: number;
}

export interface OrdenCompraRepository {
  crear(datos: NuevaOrden): Promise<OrdenCompraDTO>;
  buscarPorId(id: number): Promise<OrdenCompraDTO | null>;
  /** Las mas recientes primero. */
  listar(filtro: FiltroOrden): Promise<OrdenCompraDTO[]>;
  /**
   * Recepcion atomica: suma lo recibido a cada linea (sin pasar de lo pedido), crea los lotes con su kardex
   * y deja la orden en PARCIAL o RECIBIDA. Si algo falla no queda nada a medias.
   */
  recibir(id: number, recepcion: RecepcionOrden): Promise<OrdenCompraDTO>;
  /** Cancela lo que falta por llegar. Falla con conflicto si la orden ya se cerro. */
  cancelar(id: number, fecha: Date): Promise<OrdenCompraDTO>;
  /** Unidades pedidas y aun no recibidas en ordenes abiertas, por sucursal y medicamento. */
  enCamino(sucursalId?: number): Promise<PendienteEnCamino[]>;
  /** Ultimo proveedor y costo con que se compro cada medicamento (ordenes no canceladas). */
  ultimasCompras(): Promise<UltimaCompra[]>;
}

const INCLUDE = {
  proveedor: true,
  sucursal: true,
  items: { include: { medicamento: true }, orderBy: { id: 'asc' } },
} satisfies Prisma.OrdenCompraInclude;

type Fila = Prisma.OrdenCompraGetPayload<{ include: typeof INCLUDE }>;

const aDTO = (o: Fila): OrdenCompraDTO => ({
  id: o.id,
  estado: o.estado,
  proveedorId: o.proveedorId,
  proveedorNombre: o.proveedor.razonSocial,
  sucursalId: o.sucursalId,
  sucursalNombre: o.sucursal.nombre,
  creadorId: o.creadorId,
  observacion: o.observacion,
  fechaCreacion: o.fechaCreacion,
  fechaCierre: o.fechaCierre,
  items: o.items.map((i) => ({
    id: i.id,
    medicamentoId: i.medicamentoId,
    medicamentoNombre: i.medicamento.nombreComercial,
    codigoBarras: i.medicamento.codigoBarras,
    precioVentaBase: Number(i.medicamento.precioVentaBase),
    cantidadPedida: i.cantidadPedida,
    cantidadRecibida: i.cantidadRecibida,
    costoUnitario: Number(i.costoUnitario),
  })),
});

const cargar = async (db: Tx | PrismaClient, id: number) => aDTO(await db.ordenCompra.findUniqueOrThrow({ where: { id }, include: INCLUDE }));

/** Pasa a `nuevo` solo si la orden sigue abierta: evita recibir y cancelar a la vez. */
const cerrarSiAbierta = async (tx: Tx, id: number, data: Prisma.OrdenCompraUpdateManyMutationInput) => {
  const { count } = await tx.ordenCompra.updateMany({ where: { id, estado: { in: ['PENDIENTE', 'PARCIAL'] } }, data });
  if (count === 0) throw ConflictError('La orden ya no esta abierta (se recibio completa o se cancelo)');
};

/** Suma lo recibido a la linea solo si no se pasa de lo pedido; la misma condicion la exige un CHECK en la base. */
const sumarRecibido = async (tx: Tx, ordenId: number, detalleId: number, cantidad: number) => {
  const afectadas = await tx.$executeRaw`
    UPDATE "DETALLE_ORDEN_COMPRA" SET "cantidad_recibida" = "cantidad_recibida" + ${cantidad}
    WHERE "id_detalle_orden" = ${detalleId} AND "id_orden" = ${ordenId}
      AND "cantidad_recibida" + ${cantidad} <= "cantidad_pedida"`;
  if (afectadas === 0) throw ConflictError('La cantidad recibida supera lo que falta de la orden; actualice la pantalla');
};

const recibirEnTransaccion = async (tx: Tx, id: number, r: RecepcionOrden) => {
  await cerrarSiAbierta(tx, id, { estado: 'PARCIAL' });
  for (const linea of r.lineas) {
    await sumarRecibido(tx, id, linea.detalleId, linea.ingreso.cantidad);
    await ingresarEnTransaccion(tx, linea.ingreso);
  }
  const items = await tx.detalleOrdenCompra.findMany({ where: { ordenId: id } });
  if (items.every((i) => i.cantidadRecibida >= i.cantidadPedida)) {
    await tx.ordenCompra.update({ where: { id }, data: { estado: 'RECIBIDA', fechaCierre: r.fecha } });
  }

  // CRIT-02: Registrar en el Outbox transaccional atomico dentro de tx
  const orden = await tx.ordenCompra.findUniqueOrThrow({ where: { id } });
  const numero = `OC-${orden.fechaCreacion.getUTCFullYear()}-${String(orden.id).padStart(6, '0')}`;
  const lineasRecibidas = r.lineas.map((l) => ({
    medicamentoId: l.ingreso.medicamentoId,
    numeroLote: l.ingreso.numeroLote,
    cantidad: l.ingreso.cantidad,
    costoUnitario: l.ingreso.costoUnitario,
  }));
  const total = Math.round(lineasRecibidas.reduce((acc, l) => acc + l.cantidad * l.costoUnitario * 100, 0)) / 100;

  await tx.eventoContablePendiente.create({
    data: {
      tipoEvento: 'compra.recibida',
      origenId: `compra:${id}`,
      sucursalId: orden.sucursalId,
      payload: {
        ordenId: id,
        numero,
        proveedorId: orden.proveedorId,
        sucursalId: orden.sucursalId,
        fecha: r.fecha.toISOString(),
        total,
        lineas: lineasRecibidas,
      },
      estado: 'PENDIENTE',
    },
  });

  return cargar(tx, id);
};

export const crearOrdenCompraRepository = (db: PrismaClient): OrdenCompraRepository => ({
  crear: async (d) => {
    const fila = await db.ordenCompra.create({
      data: {
        proveedorId: d.proveedorId,
        sucursalId: d.sucursalId,
        creadorId: d.creadorId,
        observacion: d.observacion ?? null,
        items: { create: d.items.map((i) => ({ medicamentoId: i.medicamentoId, cantidadPedida: i.cantidad, costoUnitario: i.costoUnitario })) },
      },
      include: INCLUDE,
    });
    return aDTO(fila);
  },
  buscarPorId: async (id) => {
    const fila = await db.ordenCompra.findUnique({ where: { id }, include: INCLUDE });
    return fila && aDTO(fila);
  },
  listar: async ({ estado, proveedorId, sucursalId }) => {
    const filas = await db.ordenCompra.findMany({
      where: { ...(estado && { estado }), ...(proveedorId !== undefined && { proveedorId }), ...(sucursalId !== undefined && { sucursalId }) },
      include: INCLUDE,
      orderBy: { id: 'desc' },
    });
    return filas.map(aDTO);
  },
  recibir: (id, recepcion) => db.$transaction((tx) => recibirEnTransaccion(tx, id, recepcion)),
  cancelar: (id, fecha) =>
    db.$transaction(async (tx) => {
      await cerrarSiAbierta(tx, id, { estado: 'CANCELADA', fechaCierre: fecha });
      return cargar(tx, id);
    }),
  enCamino: async (sucursalId) => {
    const items = await db.detalleOrdenCompra.findMany({
      where: { orden: { estado: { in: ['PENDIENTE', 'PARCIAL'] }, ...(sucursalId !== undefined && { sucursalId }) } },
      select: { medicamentoId: true, cantidadPedida: true, cantidadRecibida: true, orden: { select: { sucursalId: true } } },
    });
    return items
      .map((i) => ({ sucursalId: i.orden.sucursalId, medicamentoId: i.medicamentoId, cantidad: i.cantidadPedida - i.cantidadRecibida }))
      .filter((i) => i.cantidad > 0);
  },
  ultimasCompras: async () => {
    const items = await db.detalleOrdenCompra.findMany({
      where: { orden: { estado: { not: 'CANCELADA' } } },
      select: { medicamentoId: true, costoUnitario: true, orden: { select: { proveedorId: true, proveedor: { select: { razonSocial: true } } } } },
      orderBy: { id: 'asc' },
    });
    // Orden ascendente: el ultimo que se guarda por medicamento es el mas reciente.
    const porMedicamento = new Map<number, UltimaCompra>();
    for (const i of items) {
      porMedicamento.set(i.medicamentoId, {
        medicamentoId: i.medicamentoId,
        proveedorId: i.orden.proveedorId,
        proveedorNombre: i.orden.proveedor.razonSocial,
        costoUnitario: Number(i.costoUnitario),
      });
    }
    return [...porMedicamento.values()];
  },
});
