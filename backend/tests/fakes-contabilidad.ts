import type {
  AsientoContableDTO,
  ContabilidadRepository,
  CuentaContableDTO,
  FiltroComprobantes,
  GestionContableDTO,
  MovimientoCuentaRaw,
  NuevoAsientoContable,
  PresupuestoDTO,
  EventoPendienteDTO,
} from '../src/repositories/contabilidad.tipos.js';
import type { SucursalDTO } from '../src/repositories/sucursal.repository.js';
import { aFechaIso } from '../src/shared/fechas.js';
import { PLAN_CUENTAS_BASE } from '../prisma/seed-contabilidad.js';

const sumarMovimientosCuenta = (cId: number, lista: AsientoContableDTO[]) => {
  let debe = 0;
  let haber = 0;
  for (const a of lista) {
    for (const d of a.detalles) {
      if (d.cuentaId === cId) {
        debe += d.debe;
        haber += d.haber;
      }
    }
  }
  return { debe, haber };
};

export function crearMundoContabilidad(sucursales: SucursalDTO[]) {
  const cuentas = new Map<number, CuentaContableDTO>();
  const gestiones = new Map<number, GestionContableDTO>();
  const comprobantes = new Map<number, AsientoContableDTO>();
  const presupuestos = new Map<number, PresupuestoDTO>();
  const eventos: EventoPendienteDTO[] = [];

  let seqCuenta = 0;
  let seqGestion = 0;
  let seqAsiento = 0;
  let seqPresupuesto = 0;
  let seqEvento = 0;

  // Sembrar gestion 2026
  const idG = ++seqGestion;
  gestiones.set(idG, {
    id: idG,
    anio: 2026,
    fechaInicio: aFechaIso(new Date('2026-01-01T00:00:00.000Z')),
    fechaFin: aFechaIso(new Date('2026-12-31T23:59:59.999Z')),
    estado: 'ABIERTA',
    fechaCierre: null,
    cerradaPor: null,
  });

  // Sembrar cuentas base
  for (const c of PLAN_CUENTAS_BASE) {
    const id = ++seqCuenta;
    cuentas.set(id, {
      id,
      codigo: c.codigo,
      nombre: c.nombre,
      nivel: c.nivel,
      tipo: c.tipo,
      padreId: null,
      padreCodigo: c.padreCodigo ?? null,
      aceptaMovimiento: c.aceptaMovimiento,
      imputable: Boolean(c.aceptaMovimiento ?? (c.nivel === 5)),
      estado: 'ACTIVA',
    });
  }

  const repoContabilidad: ContabilidadRepository = {
    listarCuentas: async () => [...cuentas.values()].sort((a, b) => a.codigo.localeCompare(b.codigo)),
    buscarCuentaPorCodigo: async (codigo: string) => [...cuentas.values()].find((c) => c.codigo === codigo) ?? null,
    buscarCuentaPorId: async (id: number) => cuentas.get(id) ?? null,
    crearCuenta: async (d: { codigo: string; nombre: string; nivel: number; tipo: string; padreId?: number | null; aceptaMovimiento: boolean }) => {
      const id = ++seqCuenta;
      const c: CuentaContableDTO = { id, codigo: d.codigo, nombre: d.nombre, nivel: d.nivel, tipo: d.tipo as CuentaContableDTO['tipo'], padreId: d.padreId ?? null, aceptaMovimiento: d.aceptaMovimiento, imputable: Boolean(d.aceptaMovimiento ?? (d.nivel === 5)), estado: 'ACTIVA' };
      cuentas.set(id, c);
      return c;
    },
    actualizarCuenta: async (id: number, d: { nombre?: string; estado?: string }) => {
      const c = cuentas.get(id)!;
      if (d.nombre) c.nombre = d.nombre;
      if (d.estado) c.estado = d.estado;
      return c;
    },
    listarGestiones: async () => [...gestiones.values()].sort((a, b) => b.anio - a.anio),
    buscarGestionPorId: async (id: number) => gestiones.get(id) ?? null,
    buscarGestionPorFecha: async (fecha: Date) => {
      const iso = aFechaIso(fecha);
      return [...gestiones.values()].find((g) => g.fechaInicio <= iso && g.fechaFin >= iso) ?? null;
    },
    crearGestion: async (d: { anio: number; fechaInicio: Date; fechaFin: Date }) => {
      const id = ++seqGestion;
      const g: GestionContableDTO = { id, anio: d.anio, fechaInicio: aFechaIso(d.fechaInicio), fechaFin: aFechaIso(d.fechaFin), estado: 'ABIERTA', fechaCierre: null, cerradaPor: null };
      gestiones.set(id, g);
      return g;
    },
    cerrarGestion: async (id: number, cerradaPor: number) => {
      const g = gestiones.get(id)!;
      g.estado = 'CERRADA';
      g.fechaCierre = new Date();
      g.cerradaPor = cerradaPor;
      return g;
    },
    crearComprobante: async (asiento: NuevoAsientoContable) => {
      const id = ++seqAsiento;
      const suc = sucursales.find((s) => s.id === asiento.sucursalId);
      const dto: AsientoContableDTO = {
        id,
        nroComprobante: asiento.nroComprobante,
        fechaContable: aFechaIso(asiento.fechaContable),
        tipo: asiento.tipo,
        origen: asiento.origen ?? 'MANUAL',
        referenciaId: asiento.referenciaId ?? null,
        glosa: asiento.glosa,
        totalDebe: asiento.totalDebe,
        totalHaber: asiento.totalHaber,
        estado: 'VALIDO',
        sucursalId: asiento.sucursalId,
        sucursalNombre: suc?.nombre ?? 'Sucursal',
        gestionId: asiento.gestionId ?? null,
        detalles: asiento.detalles.map((d, i) => {
          const c = cuentas.get(d.cuentaId)!;
          return { id: i + 1, asientoId: id, cuentaId: d.cuentaId, cuentaCodigo: c.codigo, cuentaNombre: c.nombre, cuentaTipo: c.tipo, debe: d.debe, haber: d.haber, glosaLinea: d.glosaLinea ?? null };
        }),
      };
      comprobantes.set(id, dto);
      return dto;
    },
    buscarComprobantePorId: async (id: number) => comprobantes.get(id) ?? null,
    listarComprobantes: async (f: FiltroComprobantes) =>
      [...comprobantes.values()].filter((a) => (!f.sucursalId || a.sucursalId === f.sucursalId) && (!f.tipo || a.tipo === f.tipo)).reverse().slice(0, f.limite ?? 200),
    listarMovimientosMayor: async (cuentaId: number, _where: unknown) => {
      const movs: MovimientoCuentaRaw[] = [];
      const validos = [...comprobantes.values()].filter((a) => a.estado === 'VALIDO');
      for (const a of validos) {
        for (const d of a.detalles) {
          if (d.cuentaId === cuentaId) {
            movs.push({ cuentaId, asientoId: a.id, nroComprobante: a.nroComprobante, fechaContable: new Date(a.fechaContable), glosa: d.glosaLinea || a.glosa, debe: d.debe, haber: d.haber });
          }
        }
      }
      return movs;
    },
    obtenerSumasCuentas: async (_where: unknown) => {
      const imputables = [...cuentas.values()].filter((c) => c.aceptaMovimiento);
      const validos = [...comprobantes.values()].filter((a) => a.estado === 'VALIDO');
      return imputables.map((c) => {
        const { debe, haber } = sumarMovimientosCuenta(c.id, validos);
        return { cuentaId: c.id, codigo: c.codigo, nombre: c.nombre, tipo: c.tipo, nivel: c.nivel, sumaDebe: debe, sumaHaber: haber };
      });
    },
    listarPresupuestos: async (gestionId: number) => [...presupuestos.values()].filter((p) => p.gestionId === gestionId),
    guardarPresupuesto: async (d: { gestionId: number; cuentaId: number; sucursalId?: number | null; periodo: string; montoPresupuestado: number }) => {
      const id = ++seqPresupuesto;
      const c = cuentas.get(d.cuentaId);
      if (!c) throw new Error(`Cuenta ${d.cuentaId} no existe en fake de contabilidad`);
      const p: PresupuestoDTO = { id, gestionId: d.gestionId, cuentaId: d.cuentaId, cuentaCodigo: c.codigo, cuentaNombre: c.nombre, sucursalId: d.sucursalId ?? null, periodo: d.periodo, montoPresupuestado: d.montoPresupuestado };
      presupuestos.set(id, p);
      return p;
    },
    registrarEventoPendiente: async (d: { tipoEvento: string; origenId: string; sucursalId: number; payload: unknown }) => {
      const id = ++seqEvento;
      const e: EventoPendienteDTO = { id, tipoEvento: d.tipoEvento, origenId: d.origenId, sucursalId: d.sucursalId, payload: d.payload, estado: 'PENDIENTE', asientoId: null, errorDetalle: null, creadoEn: new Date() };
      eventos.push(e);
      return e;
    },
    buscarEventoPendiente: async (tipoEvento: string, origenId: string) => {
      return [...eventos].reverse().find((e) => e.tipoEvento === tipoEvento && e.origenId === origenId && (e.estado === 'PENDIENTE' || e.estado === 'ERROR')) ?? null;
    },
    marcarEventoProcesado: async (id: number, asientoId: number) => {
      const e = eventos.find((x) => x.id === id);
      if (e) {
        e.estado = 'PROCESADO';
        e.asientoId = asientoId;
      }
    },
    marcarEventoError: async (id: number, error: string) => {
      const e = eventos.find((x) => x.id === id);
      if (e) {
        e.estado = 'ERROR';
        e.errorDetalle = error;
      }
    },
    listarEventosPendientes: async (f?: { estado?: string }) => eventos.filter((e) => !f?.estado || e.estado === f.estado),
  };

  return { cuentas, gestiones, comprobantes, presupuestos, eventos, repoContabilidad };
}
