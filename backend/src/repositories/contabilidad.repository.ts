import type { Prisma, PrismaClient } from '@prisma/client';
import { aFechaIso } from '../shared/fechas.js';
import type {
  AsientoContableDTO,
  ContabilidadRepository,
  CuentaContableDTO,
  DetalleAsientoDTO,
  FiltroComprobantes,
  GestionContableDTO,
  MovimientoCuentaRaw,
  NuevoAsientoContable,
  SumasCuentaRaw,
} from './contabilidad.tipos.js';

export * from './contabilidad.tipos.js';

const mapearCuenta = (c: {
  id: number;
  codigo: string;
  nombre: string;
  nivel: number;
  tipo: string;
  padreId: number | null;
  padre?: { codigo: string } | null;
  aceptaMovimiento: boolean;
  estado: string;
}): CuentaContableDTO => ({
  id: c.id,
  codigo: c.codigo,
  nombre: c.nombre,
  nivel: c.nivel,
  tipo: c.tipo as CuentaContableDTO['tipo'],
  padreId: c.padreId,
  padreCodigo: c.padre?.codigo ?? null,
  aceptaMovimiento: c.aceptaMovimiento,
  imputable: Boolean(c.aceptaMovimiento ?? (c.nivel === 5)),
  estado: c.estado,
});

const mapearGestion = (g: {
  id: number;
  anio: number;
  fechaInicio: Date;
  fechaFin: Date;
  estado: string;
  fechaCierre: Date | null;
  cerradaPor: number | null;
}): GestionContableDTO => ({
  id: g.id,
  anio: g.anio,
  fechaInicio: aFechaIso(g.fechaInicio),
  fechaFin: aFechaIso(g.fechaFin),
  estado: g.estado as GestionContableDTO['estado'],
  fechaCierre: g.fechaCierre,
  cerradaPor: g.cerradaPor,
});

type AsientoConDetalles = Prisma.AsientoContableGetPayload<{
  include: { sucursal: { select: { nombre: true } }; detalles: { include: { cuenta: { select: { codigo: true, nombre: true, tipo: true } } } } };
}>;

const mapearDetalles = (detalles: AsientoConDetalles['detalles']): DetalleAsientoDTO[] =>
  detalles.map((d) => ({
    id: d.id, asientoId: d.asientoId, cuentaId: d.cuentaId, cuentaCodigo: d.cuenta.codigo,
    cuentaNombre: d.cuenta.nombre, cuentaTipo: d.cuenta.tipo, debe: Number(d.debe), haber: Number(d.haber), glosaLinea: d.glosaLinea,
  }));

const mapearAsiento = (a: AsientoConDetalles): AsientoContableDTO => ({
  id: a.id, nroComprobante: a.nroComprobante, fechaContable: aFechaIso(a.fechaContable), tipo: a.tipo as AsientoContableDTO['tipo'],
  origen: a.origen, referenciaId: a.referenciaId, glosa: a.glosa, totalDebe: Number(a.totalDebe), totalHaber: Number(a.totalHaber),
  estado: a.estado, sucursalId: a.sucursalId, sucursalNombre: a.sucursal.nombre, gestionId: a.gestionId, detalles: mapearDetalles(a.detalles),
});

const armarWhereComprobantes = (f: FiltroComprobantes): Prisma.AsientoContableWhereInput => ({
  ...(f.sucursalId ? { sucursalId: f.sucursalId } : {}),
  ...(f.gestionId ? { gestionId: f.gestionId } : {}),
  ...(f.tipo ? { tipo: f.tipo } : {}),
  ...(f.fechaInicio || f.fechaFin
    ? {
        fechaContable: {
          ...(f.fechaInicio ? { gte: f.fechaInicio } : {}),
          ...(f.fechaFin ? { lte: f.fechaFin } : {}),
        },
      }
    : {}),
});

const crearRepoCuentas = (prisma: PrismaClient) => ({
  listarCuentas: async () => (await prisma.cuentaContable.findMany({ include: { padre: { select: { codigo: true } } }, orderBy: { codigo: 'asc' } })).map(mapearCuenta),
  buscarCuentaPorCodigo: async (codigo: string) => {
    const c = await prisma.cuentaContable.findUnique({ where: { codigo }, include: { padre: { select: { codigo: true } } } });
    return c ? mapearCuenta(c) : null;
  },
  buscarCuentaPorId: async (id: number) => {
    const c = await prisma.cuentaContable.findUnique({ where: { id }, include: { padre: { select: { codigo: true } } } });
    return c ? mapearCuenta(c) : null;
  },
  crearCuenta: async (d: { codigo: string; nombre: string; nivel: number; tipo: string; padreId?: number | null; aceptaMovimiento: boolean }) =>
    mapearCuenta(await prisma.cuentaContable.create({ data: { ...d, padreId: d.padreId ?? null }, include: { padre: { select: { codigo: true } } } })),
  actualizarCuenta: async (id: number, d: { nombre?: string; estado?: string }) =>
    mapearCuenta(await prisma.cuentaContable.update({ where: { id }, data: d, include: { padre: { select: { codigo: true } } } })),
});

const crearRepoGestiones = (prisma: PrismaClient) => ({
  listarGestiones: async () => (await prisma.gestionContable.findMany({ orderBy: { anio: 'desc' } })).map(mapearGestion),
  buscarGestionPorId: async (id: number) => {
    const g = await prisma.gestionContable.findUnique({ where: { id } });
    return g ? mapearGestion(g) : null;
  },
  buscarGestionPorFecha: async (fecha: Date) => {
    const g = await prisma.gestionContable.findFirst({ where: { fechaInicio: { lte: fecha }, fechaFin: { gte: fecha } } });
    return g ? mapearGestion(g) : null;
  },
  crearGestion: async (d: { anio: number; fechaInicio: Date; fechaFin: Date }) =>
    mapearGestion(await prisma.gestionContable.create({ data: { anio: d.anio, fechaInicio: d.fechaInicio, fechaFin: d.fechaFin } })),
  cerrarGestion: async (id: number, cerradaPor: number) =>
    mapearGestion(await prisma.gestionContable.update({ where: { id }, data: { estado: 'CERRADA', fechaCierre: new Date(), cerradaPor } })),
});

const crearRepoComprobantes = (prisma: PrismaClient) => ({
  crearComprobante: async (asiento: NuevoAsientoContable) => {
    const r = await prisma.asientoContable.create({
      data: {
        sucursalId: asiento.sucursalId,
        gestionId: asiento.gestionId ?? null,
        usuarioId: asiento.usuarioId ?? null,
        nroComprobante: asiento.nroComprobante,
        fechaContable: asiento.fechaContable,
        tipo: asiento.tipo,
        origen: asiento.origen ?? 'MANUAL',
        referenciaId: asiento.referenciaId ?? null,
        glosa: asiento.glosa,
        totalDebe: asiento.totalDebe,
        totalHaber: asiento.totalHaber,
        detalles: { create: asiento.detalles.map((d) => ({ cuentaId: d.cuentaId, debe: d.debe, haber: d.haber, glosaLinea: d.glosaLinea ?? null })) },
      },
      include: { sucursal: { select: { nombre: true } }, detalles: { include: { cuenta: { select: { codigo: true, nombre: true, tipo: true } } } } },
    });
    return mapearAsiento(r);
  },
  buscarComprobantePorId: async (id: number) => {
    const a = await prisma.asientoContable.findUnique({
      where: { id },
      include: { sucursal: { select: { nombre: true } }, detalles: { include: { cuenta: { select: { codigo: true, nombre: true, tipo: true } } } } },
    });
    return a ? mapearAsiento(a) : null;
  },
  listarComprobantes: async (f: FiltroComprobantes) => {
    const lista = await prisma.asientoContable.findMany({
      where: armarWhereComprobantes(f),
      include: { sucursal: { select: { nombre: true } }, detalles: { include: { cuenta: { select: { codigo: true, nombre: true, tipo: true } } } } },
      orderBy: [{ fechaContable: 'desc' }, { id: 'desc' }],
      take: f.limite ?? 200,
    });
    return lista.map(mapearAsiento);
  },
});

const crearRepoMayorYSumas = (prisma: PrismaClient) => ({
  listarMovimientosMayor: async (cuentaId: number, whereAsiento: Prisma.AsientoContableWhereInput): Promise<MovimientoCuentaRaw[]> => {
    const detalles = await prisma.detalleAsiento.findMany({
      where: { cuentaId, asiento: whereAsiento },
      include: { asiento: { select: { id: true, nroComprobante: true, fechaContable: true, glosa: true } } },
      orderBy: [{ asiento: { fechaContable: 'asc' } }, { id: 'asc' }],
    });
    return detalles.map((d) => ({
      cuentaId,
      asientoId: d.asiento.id,
      nroComprobante: d.asiento.nroComprobante,
      fechaContable: d.asiento.fechaContable,
      glosa: d.glosaLinea || d.asiento.glosa,
      debe: Number(d.debe),
      haber: Number(d.haber),
    }));
  },
  obtenerSumasCuentas: async (whereAsiento: Prisma.AsientoContableWhereInput): Promise<SumasCuentaRaw[]> => {
    const cuentas = await prisma.cuentaContable.findMany({ where: { aceptaMovimiento: true }, orderBy: { codigo: 'asc' } });
    const resultados: SumasCuentaRaw[] = [];
    for (const c of cuentas) {
      const agg = await prisma.detalleAsiento.aggregate({ where: { cuentaId: c.id, asiento: whereAsiento }, _sum: { debe: true, haber: true } });
      resultados.push({
        cuentaId: c.id,
        codigo: c.codigo,
        nombre: c.nombre,
        tipo: c.tipo,
        nivel: c.nivel,
        sumaDebe: Number(agg._sum.debe || 0),
        sumaHaber: Number(agg._sum.haber || 0),
      });
    }
    return resultados;
  },
});

const crearRepoPresupuestos = (prisma: PrismaClient) => ({
  listarPresupuestos: async (gestionId: number) => {
    const l = await prisma.presupuesto.findMany({ where: { gestionId }, include: { cuenta: { select: { codigo: true, nombre: true } } } });
    return l.map((p) => ({
      id: p.id,
      gestionId: p.gestionId,
      cuentaId: p.cuentaId,
      cuentaCodigo: p.cuenta.codigo,
      cuentaNombre: p.cuenta.nombre,
      sucursalId: p.sucursalId,
      periodo: p.periodo,
      montoPresupuestado: Number(p.montoPresupuestado),
    }));
  },
  guardarPresupuesto: async (d: { gestionId: number; cuentaId: number; sucursalId?: number | null; periodo: string; montoPresupuestado: number }) => {
    const p = await prisma.presupuesto.upsert({
      where: { gestionId_cuentaId_periodo: { gestionId: d.gestionId, cuentaId: d.cuentaId, periodo: d.periodo } },
      update: { montoPresupuestado: d.montoPresupuestado },
      create: { gestionId: d.gestionId, cuentaId: d.cuentaId, sucursalId: d.sucursalId ?? null, periodo: d.periodo, montoPresupuestado: d.montoPresupuestado },
      include: { cuenta: { select: { codigo: true, nombre: true } } },
    });
    return {
      id: p.id,
      gestionId: p.gestionId,
      cuentaId: p.cuentaId,
      cuentaCodigo: p.cuenta.codigo,
      cuentaNombre: p.cuenta.nombre,
      sucursalId: p.sucursalId,
      periodo: p.periodo,
      montoPresupuestado: Number(p.montoPresupuestado),
    };
  },
});

const crearRepoEventos = (prisma: PrismaClient) => ({
  registrarEventoPendiente: async (d: { tipoEvento: string; origenId: string; sucursalId: number; payload: unknown }) => {
    const e = await prisma.eventoContablePendiente.create({
      data: { tipoEvento: d.tipoEvento, origenId: d.origenId, sucursalId: d.sucursalId, payload: d.payload as Prisma.InputJsonValue, estado: 'PENDIENTE' },
    });
    return {
      id: e.id,
      tipoEvento: e.tipoEvento,
      origenId: e.origenId,
      sucursalId: e.sucursalId,
      payload: e.payload,
      estado: e.estado,
      asientoId: e.asientoId,
      errorDetalle: e.errorDetalle,
      creadoEn: e.creadoEn,
    };
  },
  buscarEventoPendiente: async (tipoEvento: string, origenId: string) => {
    const e = await prisma.eventoContablePendiente.findFirst({
      where: { tipoEvento, origenId, estado: { in: ['PENDIENTE', 'ERROR'] } },
      orderBy: { id: 'desc' },
    });
    return e
      ? {
          id: e.id,
          tipoEvento: e.tipoEvento,
          origenId: e.origenId,
          sucursalId: e.sucursalId,
          payload: e.payload,
          estado: e.estado,
          asientoId: e.asientoId,
          errorDetalle: e.errorDetalle,
          creadoEn: e.creadoEn,
        }
      : null;
  },
  marcarEventoProcesado: async (id: number, asientoId: number) => {
    await prisma.eventoContablePendiente.update({ where: { id }, data: { estado: 'PROCESADO', asientoId, procesadoEn: new Date() } });
  },
  marcarEventoError: async (id: number, error: string) => {
    await prisma.eventoContablePendiente.update({ where: { id }, data: { estado: 'ERROR', errorDetalle: error } });
  },
  listarEventosPendientes: async (f?: { estado?: string }) => {
    const l = await prisma.eventoContablePendiente.findMany({ where: f?.estado ? { estado: f.estado } : undefined, orderBy: { id: 'desc' }, take: 100 });
    return l.map((e) => ({
      id: e.id,
      tipoEvento: e.tipoEvento,
      origenId: e.origenId,
      sucursalId: e.sucursalId,
      payload: e.payload,
      estado: e.estado,
      asientoId: e.asientoId,
      errorDetalle: e.errorDetalle,
      creadoEn: e.creadoEn,
    }));
  },
});

export const crearContabilidadRepository = (prisma: PrismaClient): ContabilidadRepository => ({
  ...crearRepoCuentas(prisma),
  ...crearRepoGestiones(prisma),
  ...crearRepoComprobantes(prisma),
  ...crearRepoMayorYSumas(prisma),
  ...crearRepoPresupuestos(prisma),
  ...crearRepoEventos(prisma),
});
