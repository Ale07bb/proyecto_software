import type { Prisma, PrismaClient } from '@prisma/client';
import { ConflictError } from '../shared/errors.js';
import { aFechaIso, type FechaIso } from '../shared/fechas.js';

export interface ItemTransferenciaDTO {
  medicamentoId: number;
  medicamentoNombre: string;
  cantidad: number;
}

/** Lote que salio en el despacho (con los datos necesarios para crearlo en el destino). */
export interface LoteTransferidoDTO {
  loteOrigenId: number;
  medicamentoId: number;
  numeroLote: string;
  fechaFabricacion: FechaIso;
  fechaVencimiento: FechaIso;
  costoUnitario: number;
  cantidad: number;
}

export interface TransferenciaDTO {
  id: number;
  estado: string;
  origenId: number;
  origenNombre: string;
  destinoId: number;
  destinoNombre: string;
  solicitanteId: number;
  fechaSolicitud: Date;
  fechaAprobacion: Date | null;
  fechaDespacho: Date | null;
  fechaRecepcion: Date | null;
  guiaRemision: string | null;
  guiaFirma: string | null;
  observacion: string | null;
  items: ItemTransferenciaDTO[];
  lotes: LoteTransferidoDTO[];
}

export interface FiltroTransferencia {
  estado?: string;
  /** Muestra las transferencias donde esta sucursal es origen o destino. */
  sucursalId?: number;
}

export interface NuevaTransferencia {
  origenId: number;
  destinoId: number;
  solicitanteId: number;
  observacion?: string | null;
  items: { medicamentoId: number; cantidad: number }[];
}

export interface PlanDespacho {
  usuarioId: number | null;
  fecha: Date;
  guiaRemision: string;
  guiaFirma: string;
  lotes: { loteOrigenId: number; cantidad: number }[];
}

export interface TransferenciaRepository {
  crear(datos: NuevaTransferencia): Promise<TransferenciaDTO>;
  buscarPorId(id: number): Promise<TransferenciaDTO | null>;
  listar(filtro: FiltroTransferencia): Promise<TransferenciaDTO[]>;
  /** SOLICITADA -> APROBADA. Falla con conflicto si otro proceso ya la cambio. */
  aprobar(id: number, usuarioId: number | null, fecha: Date): Promise<TransferenciaDTO>;
  /** APROBADA -> DESPACHADA: descuenta cada lote con guarda de stock, escribe kardex y la guia, todo en una transaccion. */
  despachar(id: number, plan: PlanDespacho): Promise<TransferenciaDTO>;
  /** DESPACHADA -> RECEPCIONADA: crea o suma los lotes en el destino y escribe kardex. */
  recibir(id: number, usuarioId: number | null, fecha: Date): Promise<TransferenciaDTO>;
}

const INCLUDE = {
  origen: true,
  destino: true,
  items: { include: { medicamento: true } },
  lotes: true,
} satisfies Prisma.TransferenciaInclude;

type Fila = Prisma.TransferenciaGetPayload<{ include: typeof INCLUDE }>;
type Tx = Prisma.TransactionClient;

const aDTO = (t: Fila): TransferenciaDTO => ({
  id: t.id,
  estado: t.estado,
  origenId: t.sucursalOrigenId,
  origenNombre: t.origen.nombre,
  destinoId: t.sucursalDestinoId,
  destinoNombre: t.destino.nombre,
  solicitanteId: t.solicitanteId,
  fechaSolicitud: t.fechaSolicitud,
  fechaAprobacion: t.fechaAprobacion,
  fechaDespacho: t.fechaDespacho,
  fechaRecepcion: t.fechaRecepcion,
  guiaRemision: t.guiaRemision,
  guiaFirma: t.guiaFirma,
  observacion: t.observacion,
  items: t.items.map((i) => ({ medicamentoId: i.medicamentoId, medicamentoNombre: i.medicamento.nombreComercial, cantidad: i.cantidad })),
  lotes: [...t.lotes]
    .sort((a, b) => a.loteOrigenId - b.loteOrigenId)
    .map((l) => ({
      loteOrigenId: l.loteOrigenId,
      medicamentoId: l.medicamentoId,
      numeroLote: l.numeroLote,
      fechaFabricacion: aFechaIso(l.fechaFabricacion),
      fechaVencimiento: aFechaIso(l.fechaVencimiento),
      costoUnitario: Number(l.costoUnitario),
      cantidad: l.cantidad,
    })),
});

/** Cambia el estado solo si sigue en el esperado: evita doble despacho o doble recepcion simultaneos. */
const cambiarEstado = async (tx: Tx, id: number, de: string, data: Prisma.TransferenciaUpdateManyMutationInput) => {
  const { count } = await tx.transferencia.updateMany({ where: { id, estado: de }, data });
  if (count === 0) throw ConflictError(`La transferencia ya no esta en estado ${de}`);
};

const cargar = async (db: Tx | PrismaClient, id: number) => aDTO(await db.transferencia.findUniqueOrThrow({ where: { id }, include: INCLUDE }));

/** Descuenta un lote con guarda de concurrencia (solo si todavia alcanza el stock) y deja kardex y la copia del lote. */
const sacarDeLote = async (tx: Tx, t: { id: number; sucursalOrigenId: number }, plan: PlanDespacho, salida: PlanDespacho['lotes'][number]) => {
  const { count } = await tx.loteMedicamento.updateMany({
    where: { id: salida.loteOrigenId, stockActual: { gte: salida.cantidad }, estado: 'VIGENTE' },
    data: { stockActual: { decrement: salida.cantidad } },
  });
  if (count === 0) throw ConflictError('El stock cambio mientras se despachaba; vuelva a intentarlo');
  const lote = await tx.loteMedicamento.findUniqueOrThrow({ where: { id: salida.loteOrigenId } });
  await tx.movimientoInventario.create({
    data: {
      loteId: lote.id, sucursalId: t.sucursalOrigenId, usuarioId: plan.usuarioId, tipo: 'TRANSFERENCIA_SALIDA',
      cantidad: -salida.cantidad, stockResultante: lote.stockActual, referencia: plan.guiaRemision,
    },
  });
  await tx.transferenciaLote.create({
    data: {
      transferenciaId: t.id, loteOrigenId: lote.id, medicamentoId: lote.medicamentoId, numeroLote: lote.numeroLote,
      fechaFabricacion: lote.fechaFabricacion, fechaVencimiento: lote.fechaVencimiento,
      costoUnitario: lote.costoUnitario, cantidad: salida.cantidad,
    },
  });
};

const despacharEnTransaccion = async (tx: Tx, id: number, plan: PlanDespacho) => {
  const t = await tx.transferencia.findUniqueOrThrow({ where: { id } });
  for (const salida of plan.lotes) await sacarDeLote(tx, t, plan, salida);
  await cambiarEstado(tx, id, 'APROBADA', {
    estado: 'DESPACHADA', despachadorId: plan.usuarioId, fechaDespacho: plan.fecha,
    guiaRemision: plan.guiaRemision, guiaFirma: plan.guiaFirma,
  });
  return cargar(tx, id);
};

type LoteCopiado = Prisma.TransferenciaLoteGetPayload<object>;
interface Destino {
  sucursalDestinoId: number;
  guiaRemision: string | null;
}

/** Crea el lote en el destino o suma al que ya existe (mismo numero de lote) y escribe kardex. */
const entrarEnDestino = async (tx: Tx, t: Destino, l: LoteCopiado, usuarioId: number | null) => {
  const clave = { medicamentoId_sucursalId_numeroLote: { medicamentoId: l.medicamentoId, sucursalId: t.sucursalDestinoId, numeroLote: l.numeroLote } };
  const existente = await tx.loteMedicamento.findUnique({ where: clave });
  const lote = existente
    ? await tx.loteMedicamento.update({ where: { id: existente.id }, data: { stockActual: { increment: l.cantidad } } })
    : await tx.loteMedicamento.create({
        data: {
          medicamentoId: l.medicamentoId, sucursalId: t.sucursalDestinoId, numeroLote: l.numeroLote,
          fechaFabricacion: l.fechaFabricacion, fechaVencimiento: l.fechaVencimiento,
          stockActual: l.cantidad, costoUnitario: l.costoUnitario,
        },
      });
  await tx.movimientoInventario.create({
    data: {
      loteId: lote.id, sucursalId: t.sucursalDestinoId, usuarioId, tipo: 'TRANSFERENCIA_ENTRADA',
      cantidad: l.cantidad, stockResultante: lote.stockActual, referencia: t.guiaRemision,
    },
  });
};

const recibirEnTransaccion = async (tx: Tx, id: number, usuarioId: number | null, fecha: Date) => {
  const t = await tx.transferencia.findUniqueOrThrow({ where: { id }, include: { lotes: true } });
  await cambiarEstado(tx, id, 'DESPACHADA', { estado: 'RECEPCIONADA', receptorId: usuarioId, fechaRecepcion: fecha });
  for (const l of t.lotes) await entrarEnDestino(tx, t, l, usuarioId);
  return cargar(tx, id);
};

export const crearTransferenciaRepository = (db: PrismaClient): TransferenciaRepository => ({
  crear: async (d) => {
    const fila = await db.transferencia.create({
      data: {
        sucursalOrigenId: d.origenId,
        sucursalDestinoId: d.destinoId,
        solicitanteId: d.solicitanteId,
        observacion: d.observacion ?? null,
        items: { create: d.items },
      },
      include: INCLUDE,
    });
    return aDTO(fila);
  },
  buscarPorId: async (id) => {
    const fila = await db.transferencia.findUnique({ where: { id }, include: INCLUDE });
    return fila && aDTO(fila);
  },
  listar: async ({ estado, sucursalId }) => {
    const filas = await db.transferencia.findMany({
      where: {
        ...(estado && { estado }),
        ...(sucursalId !== undefined && { OR: [{ sucursalOrigenId: sucursalId }, { sucursalDestinoId: sucursalId }] }),
      },
      include: INCLUDE,
      orderBy: { id: 'desc' },
    });
    return filas.map(aDTO);
  },
  aprobar: (id, usuarioId, fecha) =>
    db.$transaction(async (tx) => {
      await cambiarEstado(tx, id, 'SOLICITADA', { estado: 'APROBADA', aprobadorId: usuarioId, fechaAprobacion: fecha });
      return cargar(tx, id);
    }),
  despachar: (id, plan) => db.$transaction((tx) => despacharEnTransaccion(tx, id, plan)),
  recibir: (id, usuarioId, fecha) => db.$transaction((tx) => recibirEnTransaccion(tx, id, usuarioId, fecha)),
});
