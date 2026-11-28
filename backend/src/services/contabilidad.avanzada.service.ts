import { NotFoundError } from '../shared/errors.js';
import type {
  ActaNotarialDestruccionDTO,
  AsientoContableDTO,
  DepreciacionActivoDTO,
  DuPontYCCCDTO,
  LineaBalanceComprobacionDTO,
  MayorMovimientoDTO,
  PuntoEquilibrioDTO,
  SimulacionTributariaDTO,
} from '../repositories/contabilidad.repository.js';
import {
  calcularDuPontYCCC,
  calcularPuntoEquilibrioMultiproducto,
  calcularRatiosFinancieros,
  calcularSaldoCuenta,
  generarActaNotarial,
  generarNumeroComprobante,
  planificarAsientoBajaVencimiento,
  planificarAsientoDepreciacion,
  redondear2,
  simularLiquidacionTributaria,
  type PlanAsientoResultado,
} from './contabilidad.reglas.js';
import { armarBalanceGeneral, armarEstadoResultados, compararPresupuesto } from './contabilidad.estados.js';
import type { ContabilidadServiceDeps } from './contabilidad.service.js';

const extraerMontoBruto = (montoNeto: number | undefined, defaultVal: number, filtroMonto?: number): number => {
  if (filtroMonto !== undefined && filtroMonto >= 0) return redondear2(filtroMonto);
  return montoNeto && montoNeto > 0 ? redondear2(montoNeto / 0.87) : defaultVal;
};

export class ContabilidadAvanzadaService {
  constructor(
    private readonly deps: ContabilidadServiceDeps,
    private readonly validarGestion: (f: Date) => Promise<{ id: number; anio: number }>,
    private readonly resolverLineas: (p: PlanAsientoResultado) => Promise<{ cuentaId: number; debe: number; haber: number; glosaLinea?: string }[]>,
    private readonly obtenerLineasBalance: (filtro: { gestionId?: number; sucursalId?: number }) => Promise<LineaBalanceComprobacionDTO[]>,
  ) {}

  async obtenerMovimientosCuenta(cuentaId: number, filtro?: { gestionId?: number; sucursalId?: number }) {
    const c = await this.deps.contabilidad.buscarCuentaPorId(cuentaId);
    if (!c) throw NotFoundError(`Cuenta contable ID ${cuentaId} no encontrada`);
    const whereAsiento = {
      estado: 'VALIDO',
      ...(filtro?.sucursalId ? { sucursalId: filtro.sucursalId } : {}),
      ...(filtro?.gestionId ? { gestionId: filtro.gestionId } : {}),
    };
    const rawMovs = await this.deps.contabilidad.listarMovimientosMayor(cuentaId, whereAsiento);
    let saldo = 0;
    let sumaDebe = 0;
    let sumaHaber = 0;
    const esDeudor = c.tipo === 'ACTIVO' || c.tipo === 'GASTO';
    const movimientos: MayorMovimientoDTO[] = rawMovs.map((m) => {
      sumaDebe = redondear2(sumaDebe + m.debe);
      sumaHaber = redondear2(sumaHaber + m.haber);
      saldo = esDeudor ? redondear2(saldo + m.debe - m.haber) : redondear2(saldo + m.haber - m.debe);
      return {
        asientoId: m.asientoId, nroComprobante: m.nroComprobante,
        fechaContable: m.fechaContable.toISOString().slice(0, 10),
        glosa: m.glosa, debe: m.debe, haber: m.haber, saldoAcumulado: saldo,
      };
    });
    const s = calcularSaldoCuenta(c.tipo, sumaDebe, sumaHaber);
    return {
      cuenta: c, sumaDebe: s.sumaDebe, sumaHaber: s.sumaHaber, saldoActual: s.saldoNeto,
      tipoSaldo: esDeudor ? 'DEUDOR' : 'ACREEDOR', movimientos,
    };
  }

  async simularLiquidacionTributaria(filtro: {
    gestionId?: number; sucursalId?: number; periodo?: string;
    ventasBrutas?: number; comprasBrutas?: number;
    saldoCreditoAnterior?: number; saldoIueDisponible?: number;
  }): Promise<SimulacionTributariaDTO> {
    const lineas = await this.obtenerLineasBalance(filtro);
    const cVentas = lineas.find((l) => l.codigo === '4.1.1.01');
    const cCompras = lineas.find((l) => l.codigo === '1.1.4.01');
    const vb = extraerMontoBruto(cVentas?.saldoAcreedor, 125000.0, filtro.ventasBrutas);
    const cb = extraerMontoBruto(cCompras?.sumaDebe, 85000.0, filtro.comprasBrutas);
    return simularLiquidacionTributaria({
      periodo: filtro.periodo || new Date().toISOString().slice(0, 7),
      ventasBrutas: vb, comprasBrutas: cb,
      saldoCreditoAnterior: filtro.saldoCreditoAnterior ?? 1200.0,
      saldoIueDisponible: filtro.saldoIueDisponible ?? 8500.0,
    });
  }

  async obtenerPuntoEquilibrio(query?: { alquiler?: number; sueldos?: number; servicios?: number; segurosSoftware?: number }): Promise<PuntoEquilibrioDTO> {
    return calcularPuntoEquilibrioMultiproducto({
      costosFijos: {
        alquiler: query?.alquiler ?? 12000, sueldos: query?.sueldos ?? 24000,
        servicios: query?.servicios ?? 4500, segurosSoftware: query?.segurosSoftware ?? 3500,
      },
    });
  }

  async obtenerDuPontYCCC(filtro: { gestionId?: number; sucursalId?: number }): Promise<DuPontYCCCDTO> {
    const lineas = await this.obtenerLineasBalance(filtro);
    if (lineas.length === 0) {
      return calcularDuPontYCCC({
        activoTotal: 650000,
        patrimonioTotal: 420000,
        ventasTotales: 850000,
        costoVentas: 480000,
        utilidadNeta: 125000,
        inventarioPromedio: 180000,
        cuentasPorCobrar: 35000,
        cuentasPorPagar: 62000,
        comprasTotales: 450000,
      });
    }

    const bg = armarBalanceGeneral(lineas);
    const er = armarEstadoResultados(lineas);
    const cInv = lineas.find((l) => l.codigo === '1.1.4.01');
    const cCxc = lineas.find((l) => l.codigo === '1.1.3.01');
    const cCxp = lineas.find((l) => l.codigo === '2.1.1.01');

    return calcularDuPontYCCC({
      activoTotal: bg.totalActivo,
      patrimonioTotal: bg.totalPatrimonio,
      ventasTotales: er.ingresosOperativos,
      costoVentas: er.costoVentas,
      utilidadNeta: er.utilidadNeta,
      inventarioPromedio: cInv?.saldoDeudor ?? 0,
      cuentasPorCobrar: cCxc?.saldoDeudor ?? 0,
      cuentasPorPagar: cCxp?.saldoAcreedor ?? 0,
      comprasTotales: cInv?.sumaDebe ?? er.costoVentas,
    });
  }

  private async asegurarCuentaBajaCaducidad(): Promise<void> {
    const existe = await this.deps.contabilidad.buscarCuentaPorCodigo('5.2.1.06');
    if (!existe) {
      const padre = await this.deps.contabilidad.buscarCuentaPorCodigo('5.2.1.0');
      await this.deps.contabilidad.crearCuenta({
        codigo: '5.2.1.06', nombre: 'Pérdida por Mermas y Caducidad de Fármacos',
        nivel: 5, tipo: 'GASTO', padreId: padre?.id ?? null, aceptaMovimiento: true,
      });
    }
  }

  async procesarBajaPorVencimiento(data: {
    sucursalId: number; notarioNombre: string; notarioNumero: string; motivo: string;
    lotes: { medicamentoId: number; codigoMedicamento: string; nombreMedicamento: string; nroLote: string; fechaVencimiento: string; cantidad: number; costoUnitario: number }[];
  }, usuarioId?: number): Promise<{ asiento: AsientoContableDTO; acta: ActaNotarialDestruccionDTO }> {
    const gestion = await this.validarGestion(new Date());
    const sucursal = await this.deps.sucursales.buscarPorId(data.sucursalId);
    await this.asegurarCuentaBajaCaducidad();

    const plan = planificarAsientoBajaVencimiento({ lotes: data.lotes, motivo: data.motivo });
    const lineas = await this.resolverLineas(plan);
    const nro = generarNumeroComprobante(plan.tipo, Date.now() % 1000000, gestion.anio);

    const asiento = await this.deps.contabilidad.crearComprobante({
      sucursalId: data.sucursalId, gestionId: gestion.id, usuarioId: usuarioId ?? null,
      nroComprobante: nro, fechaContable: new Date(), tipo: plan.tipo, origen: 'BAJA_INVENTARIO',
      referenciaId: `baja-caducidad:${Date.now()}`, glosa: plan.glosa,
      totalDebe: plan.totalDebe, totalHaber: plan.totalHaber, detalles: lineas,
    });

    const acta = generarActaNotarial({
      sucursalId: data.sucursalId, sucursalNombre: sucursal?.nombre || 'Sucursal Central',
      notarioNombre: data.notarioNombre, notarioNumero: data.notarioNumero,
      motivoBaja: data.motivo, lotes: data.lotes, asientoId: asiento.id, nroComprobante: asiento.nroComprobante,
    });

    await this.deps.bitacora.registrar({
      usuarioId, accion: 'BAJA_INVENTARIO_VENCIMIENTO', entidad: 'ASIENTO_CONTABLE',
      entidadId: String(asiento.id), detalle: { nroActa: acta.nroActa, totalBs: acta.costoTotalPerdidaBs },
    });

    return { asiento, acta };
  }

  private async asegurarCuentasDepreciacion(): Promise<void> {
    const cGasto = await this.deps.contabilidad.buscarCuentaPorCodigo('5.2.1.07');
    if (!cGasto) {
      const padreG = await this.deps.contabilidad.buscarCuentaPorCodigo('5.2.1.0');
      await this.deps.contabilidad.crearCuenta({
        codigo: '5.2.1.07', nombre: 'Depreciación Equipos de Computación',
        nivel: 5, tipo: 'GASTO', padreId: padreG?.id ?? null, aceptaMovimiento: true,
      });
    }
    const cContra = await this.deps.contabilidad.buscarCuentaPorCodigo('1.2.1.02');
    if (!cContra) {
      const padreA = await this.deps.contabilidad.buscarCuentaPorCodigo('1.2.1.0');
      await this.deps.contabilidad.crearCuenta({
        codigo: '1.2.1.02', nombre: 'Depreciación Acumulada Equipos de Computación',
        nivel: 5, tipo: 'ACTIVO', padreId: padreA?.id ?? null, aceptaMovimiento: true,
      });
    }
  }

  async procesarDepreciacionMensual(data: { sucursalId: number; periodo: string; valorActivo?: number }, usuarioId?: number): Promise<DepreciacionActivoDTO> {
    const gestion = await this.validarGestion(new Date());
    await this.asegurarCuentasDepreciacion();
    let valor = data.valorActivo;
    if (!valor || valor <= 0) {
      const sumas = await this.deps.contabilidad.obtenerSumasCuentas({ estado: 'VALIDO' });
      const itemActivo = sumas.find((s) => s.codigo === '1.2.1.01');
      valor = itemActivo && itemActivo.sumaDebe > 0 ? itemActivo.sumaDebe : 120000;
    }

    const plan = planificarAsientoDepreciacion({ valorActivo: valor, periodo: data.periodo });
    const lineas = await this.resolverLineas(plan);
    const nro = generarNumeroComprobante(plan.tipo, Date.now() % 1000000, gestion.anio);

    const asiento = await this.deps.contabilidad.crearComprobante({
      sucursalId: data.sucursalId, gestionId: gestion.id, usuarioId: usuarioId ?? null,
      nroComprobante: nro, fechaContable: new Date(), tipo: plan.tipo, origen: 'DEPRECIACION',
      referenciaId: `depreciacion:${data.periodo}`, glosa: plan.glosa,
      totalDebe: plan.totalDebe, totalHaber: plan.totalHaber, detalles: lineas,
    });

    await this.deps.bitacora.registrar({
      usuarioId, accion: 'DEPRECIACION_MENSUAL_ACTIVOS', entidad: 'ASIENTO_CONTABLE',
      entidadId: String(asiento.id), detalle: { nroComprobante: asiento.nroComprobante, periodo: data.periodo, cuota: plan.totalDebe },
    });

    return {
      asientoId: asiento.id, nroComprobante: asiento.nroComprobante, periodo: data.periodo,
      valorActivoHistorico: valor, alicuotaAnual: 0.25, mesesVidaUtil: 48,
      cuotaMensualDepreciacion: plan.totalDebe, cuentaGasto: '5.2.1.07', cuentaContraActivo: '1.2.1.02',
    };
  }

  async obtenerPresupuestos(gestionId: number) { return this.deps.contabilidad.listarPresupuestos(gestionId); }

  async guardarPresupuesto(data: { gestionId: number; cuentaId: number; sucursalId?: number | null; periodo: string; montoPresupuestado: number }, usuarioId?: number) {
    const p = await this.deps.contabilidad.guardarPresupuesto(data);
    await this.deps.bitacora.registrar({ usuarioId, accion: 'GUARDAR_PRESUPUESTO', entidad: 'PRESUPUESTO', entidadId: String(p.id), detalle: data });
    return p;
  }

  async obtenerEjecucionPresupuestaria(gestionId: number) {
    const presupuestos = await this.deps.contabilidad.listarPresupuestos(gestionId);
    const lineas = await this.obtenerLineasBalance({ gestionId });
    return compararPresupuesto(presupuestos, lineas);
  }

  async obtenerIndicadores(gestionId?: number, sucursalId?: number) {
    const lineas = await this.obtenerLineasBalance({ gestionId, sucursalId });
    const bg = armarBalanceGeneral(lineas);
    const er = armarEstadoResultados(lineas);
    return calcularRatiosFinancieros({
      activoCorriente: bg.totalActivoCorriente, pasivoCorriente: bg.totalPasivoCorriente,
      activoTotal: bg.totalActivo, pasivoTotal: bg.totalPasivo, patrimonioTotal: bg.totalPatrimonio,
      ventasTotales: er.ingresosOperativos, utilidadNeta: er.utilidadNeta,
    });
  }
}

