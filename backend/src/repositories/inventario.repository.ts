import type { Prisma, PrismaClient } from '@prisma/client';
import { aFechaIso, aUtc, type FechaIso } from '../shared/fechas.js';

export interface LoteDTO {
  id: number;
  medicamentoId: number;
  medicamentoNombre: string;
  codigoBarras: string;
  stockMinimo: number;
  puntoReorden: number;
  sucursalId: number;
  sucursalNombre: string;
  numeroLote: string;
  fechaFabricacion: FechaIso;
  fechaVencimiento: FechaIso;
  stockActual: number;
  costoUnitario: number;
  estado: string;
}

export interface FiltroLotes {
  sucursalId?: number;
  medicamentoId?: number;
  soloConStock?: boolean;
}

export interface MovimientoDTO {
  id: string;
  loteId: number;
  tipo: string;
  cantidad: number;
  stockResultante: number;
  referencia: string | null;
  motivo: string | null;
  usuarioId: number | null;
  usuarioNombre: string | null;
  fechaHora: Date;
}

/** Ingreso de mercaderia a un lote (nuevo o existente); el service ya calculo el costo final. */
export interface IngresoLote {
  medicamentoId: number;
  sucursalId: number;
  numeroLote: string;
  fechaFabricacion: FechaIso;
  fechaVencimiento: FechaIso;
  cantidad: number;
  costoUnitario: number;
  usuarioId: number | null;
  tipo: string;
  referencia?: string | null;
  motivo?: string | null;
}

/** Contrato de la capa de datos de lotes y kardex. Cada operacion que cambia stock es atomica y deja su linea de kardex. */
export interface InventarioRepository {
  /** Entrega los lotes en orden FEFO: vencimiento ascendente. */
  listarLotes(filtro: FiltroLotes): Promise<LoteDTO[]>;
  buscarLote(id: number): Promise<LoteDTO | null>;
  buscarLotePorNumero(medicamentoId: number, sucursalId: number, numeroLote: string): Promise<LoteDTO | null>;
  /** Crea el lote o suma al existente, y escribe el movimiento, en una sola transaccion. */
  ingresarLote(ingreso: IngresoLote): Promise<LoteDTO>;
  /** Pasa a CUARENTENA_BAJA los lotes vigentes con stock que vencen en `hoy` o antes; devuelve los afectados. */
  bloquearVencidos(hoy: FechaIso): Promise<LoteDTO[]>;
  kardex(loteId: number): Promise<MovimientoDTO[]>;
  actualizarUmbrales(medicamentoId: number, stockMinimo: number, puntoReorden: number): Promise<void>;
}

const INCLUDE = { medicamento: true, sucursal: true } as const;

type FilaLote = Prisma.LoteMedicamentoGetPayload<{ include: typeof INCLUDE }>;

export const aLoteDTO = (l: FilaLote): LoteDTO => ({
  id: l.id,
  medicamentoId: l.medicamentoId,
  medicamentoNombre: l.medicamento.nombreComercial,
  codigoBarras: l.medicamento.codigoBarras,
  stockMinimo: l.medicamento.stockMinimo,
  puntoReorden: l.medicamento.puntoReorden,
  sucursalId: l.sucursalId,
  sucursalNombre: l.sucursal.nombre,
  numeroLote: l.numeroLote,
  fechaFabricacion: aFechaIso(l.fechaFabricacion),
  fechaVencimiento: aFechaIso(l.fechaVencimiento),
  stockActual: l.stockActual,
  costoUnitario: Number(l.costoUnitario),
  estado: l.estado,
});

export type Tx = Prisma.TransactionClient;

const claveLote = (l: { medicamentoId: number; sucursalId: number; numeroLote: string }) => ({
  medicamentoId_sucursalId_numeroLote: { medicamentoId: l.medicamentoId, sucursalId: l.sucursalId, numeroLote: l.numeroLote },
});

/** Suma al lote existente o crea uno nuevo, y escribe la linea de kardex. Se ejecuta dentro de una transaccion. */
export const ingresarEnTransaccion = async (tx: Tx, ing: IngresoLote): Promise<LoteDTO> => {
  const existente = await tx.loteMedicamento.findUnique({ where: claveLote(ing) });
  const lote = existente
    ? await tx.loteMedicamento.update({
        where: { id: existente.id },
        data: { stockActual: { increment: ing.cantidad }, costoUnitario: ing.costoUnitario },
        include: INCLUDE,
      })
    : await tx.loteMedicamento.create({
        data: {
          medicamentoId: ing.medicamentoId,
          sucursalId: ing.sucursalId,
          numeroLote: ing.numeroLote,
          fechaFabricacion: aUtc(ing.fechaFabricacion),
          fechaVencimiento: aUtc(ing.fechaVencimiento),
          stockActual: ing.cantidad,
          costoUnitario: ing.costoUnitario,
        },
        include: INCLUDE,
      });
  await tx.movimientoInventario.create({
    data: {
      loteId: lote.id,
      sucursalId: ing.sucursalId,
      usuarioId: ing.usuarioId,
      tipo: ing.tipo,
      cantidad: ing.cantidad,
      stockResultante: lote.stockActual,
      referencia: ing.referencia ?? null,
      motivo: ing.motivo ?? null,
    },
  });
  return aLoteDTO(lote);
};

const kardexDe = async (db: PrismaClient, loteId: number): Promise<MovimientoDTO[]> => {
  const filas = await db.movimientoInventario.findMany({ where: { loteId }, orderBy: { id: 'asc' } });
  const ids = [...new Set(filas.map((f) => f.usuarioId).filter((x): x is number => x !== null))];
  const usuarios = await db.usuario.findMany({ where: { id: { in: ids } }, select: { id: true, nombre: true } });
  const nombres = new Map(usuarios.map((u) => [u.id, u.nombre]));
  return filas.map((f) => ({
    id: String(f.id),
    loteId: f.loteId,
    tipo: f.tipo,
    cantidad: f.cantidad,
    stockResultante: f.stockResultante,
    referencia: f.referencia,
    motivo: f.motivo,
    usuarioId: f.usuarioId,
    usuarioNombre: f.usuarioId === null ? null : (nombres.get(f.usuarioId) ?? null),
    fechaHora: f.fechaHora,
  }));
};

const bloquearVencidosDe = async (db: PrismaClient, hoy: FechaIso): Promise<LoteDTO[]> => {
  const where = { estado: 'VIGENTE', stockActual: { gt: 0 }, fechaVencimiento: { lte: aUtc(hoy) } };
  const afectados = await db.loteMedicamento.findMany({ where, include: INCLUDE });
  if (afectados.length === 0) return [];
  await db.loteMedicamento.updateMany({
    where: { id: { in: afectados.map((l) => l.id) }, estado: 'VIGENTE' },
    data: { estado: 'CUARENTENA_BAJA' },
  });
  return afectados.map((l) => aLoteDTO({ ...l, estado: 'CUARENTENA_BAJA' }));
};

export const crearInventarioRepository = (db: PrismaClient): InventarioRepository => ({
  listarLotes: async ({ sucursalId, medicamentoId, soloConStock }) => {
    const filas = await db.loteMedicamento.findMany({
      where: {
        ...(sucursalId !== undefined && { sucursalId }),
        ...(medicamentoId !== undefined && { medicamentoId }),
        ...(soloConStock && { stockActual: { gt: 0 } }),
      },
      include: INCLUDE,
      // Orden FEFO: el que vence primero, primero.
      orderBy: [{ fechaVencimiento: 'asc' }, { id: 'asc' }],
    });
    return filas.map(aLoteDTO);
  },
  buscarLote: async (id) => {
    const fila = await db.loteMedicamento.findUnique({ where: { id }, include: INCLUDE });
    return fila && aLoteDTO(fila);
  },
  buscarLotePorNumero: async (medicamentoId, sucursalId, numeroLote) => {
    const fila = await db.loteMedicamento.findUnique({ where: claveLote({ medicamentoId, sucursalId, numeroLote }), include: INCLUDE });
    return fila && aLoteDTO(fila);
  },
  ingresarLote: (ing) => db.$transaction((tx) => ingresarEnTransaccion(tx, ing)),
  bloquearVencidos: (hoy) => bloquearVencidosDe(db, hoy),
  kardex: (loteId) => kardexDe(db, loteId),
  actualizarUmbrales: async (medicamentoId, stockMinimo, puntoReorden) => {
    await db.medicamento.update({ where: { id: medicamentoId }, data: { stockMinimo, puntoReorden } });
  },
});
