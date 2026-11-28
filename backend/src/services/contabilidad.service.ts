import type { Logger } from 'pino';
import { ConflictError, NotFoundError, UnprocessableEntityError } from '../shared/errors.js';
import type { BitacoraService } from './bitacora.service.js';
import type { SucursalRepository } from '../repositories/sucursal.repository.js';
import type {
  AsientoContableDTO, ContabilidadRepository, CuentaContableDTO,
  FiltroComprobantes, GestionContableDTO, LineaBalanceComprobacionDTO,
} from '../repositories/contabilidad.repository.js';
import type { CompraRecibida, VentaEvento } from '../shared/eventos.js';
import {
  calcularSaldoCuenta, generarNumeroComprobante,
  planificarAsientoCompra, planificarAsientoVenta, planificarAsientoVentaAnulada,
  validarCuadratura, type PlanAsientoResultado,
} from './contabilidad.reglas.js';
import {
  armarBalanceGeneral,
  armarEstadoResultados,
  armarFlujoCaja,
  exportarBalanceGeneral,
  exportarEstadoResultados,
  exportarFlujoCaja,
} from './contabilidad.estados.js';
import { armarLibroMayor, generarBalanceComprobacion, generarLibroDiario } from './contabilidad.libros.js';
import type { FormatoExportacion } from './contabilidad.exportador.js';
import { ContabilidadAvanzadaService } from './contabilidad.avanzada.service.js';

export interface ContabilidadServiceDeps {
  contabilidad: ContabilidadRepository;
  sucursales: SucursalRepository;
  bitacora: BitacoraService;
  log: Logger;
}

export class ContabilidadService {
  private readonly avanzada: ContabilidadAvanzadaService;

  constructor(private readonly deps: ContabilidadServiceDeps) {
    this.avanzada = new ContabilidadAvanzadaService(
      deps, (f) => this.validarGestionAbierta(f), (p) => this.resolverLineasPlan(p),
      (f) => this.obtenerBalanceComprobacion(f, 'json') as Promise<LineaBalanceComprobacionDTO[]>,
    );
  }

  async listarCuentas(): Promise<CuentaContableDTO[]> { return this.deps.contabilidad.listarCuentas(); }

  async crearCuenta(data: { codigo: string; nombre: string; nivel: number; tipo: string; padreId?: number | null; aceptaMovimiento: boolean }, usuarioId?: number): Promise<CuentaContableDTO> {
    const existe = await this.deps.contabilidad.buscarCuentaPorCodigo(data.codigo);
    if (existe) throw ConflictError(`Ya existe una cuenta contable con el codigo ${data.codigo}`);
    const c = await this.deps.contabilidad.crearCuenta(data);
    await this.deps.bitacora.registrar({ usuarioId, accion: 'CREAR_CUENTA_CONTABLE', entidad: 'CUENTA_CONTABLE', entidadId: String(c.id), detalle: { codigo: c.codigo } });
    return c;
  }

  async actualizarCuenta(id: number, data: { nombre?: string; estado?: string }, usuarioId?: number): Promise<CuentaContableDTO> {
    const c = await this.deps.contabilidad.actualizarCuenta(id, data);
    await this.deps.bitacora.registrar({ usuarioId, accion: 'ACTUALIZAR_CUENTA_CONTABLE', entidad: 'CUENTA_CONTABLE', entidadId: String(c.id), detalle: data });
    return c;
  }

  async listarGestiones(): Promise<GestionContableDTO[]> { return this.deps.contabilidad.listarGestiones(); }

  async crearGestion(data: { anio: number; fechaInicio: string; fechaFin: string }, usuarioId?: number): Promise<GestionContableDTO> {
    const g = await this.deps.contabilidad.crearGestion({ anio: data.anio, fechaInicio: new Date(data.fechaInicio), fechaFin: new Date(data.fechaFin) });
    await this.deps.bitacora.registrar({ usuarioId, accion: 'CREAR_GESTION_CONTABLE', entidad: 'GESTION_CONTABLE', entidadId: String(g.id), detalle: { anio: g.anio } });
    return g;
  }

  async cerrarGestion(id: number, usuarioId: number): Promise<GestionContableDTO> {
    const g = await this.deps.contabilidad.buscarGestionPorId(id);
    if (!g) throw NotFoundError('Gestion contable no encontrada');
    if (g.estado === 'CERRADA') throw ConflictError('La gestion contable ya se encuentra cerrada');
    const cerrada = await this.deps.contabilidad.cerrarGestion(id, usuarioId);
    await this.deps.bitacora.registrar({ usuarioId, accion: 'CERRAR_GESTION_CONTABLE', entidad: 'GESTION_CONTABLE', entidadId: String(id), detalle: { anio: g.anio } });
    return cerrada;
  }

  private async validarGestionAbierta(fecha: Date): Promise<GestionContableDTO> {
    const gestion = await this.deps.contabilidad.buscarGestionPorFecha(fecha);
    if (!gestion) throw UnprocessableEntityError('No existe una gestion contable configurada para la fecha indicada');
    if (gestion.estado === 'CERRADA') throw UnprocessableEntityError(`La gestion contable ${gestion.anio} se encuentra cerrada. No admite movimientos.`);
    return gestion;
  }

  async crearComprobante(params: {
    sucursalId: number;
    fechaContable: string;
    tipo: 'INGRESO' | 'EGRESO' | 'TRASPASO';
    glosa: string;
    lineas: { cuentaId: number; debe: number; haber: number; glosaLinea?: string }[];
  }, usuarioId?: number): Promise<AsientoContableDTO> {
    const fecha = new Date(params.fechaContable);
    const gestion = await this.validarGestionAbierta(fecha);
    const cuadre = validarCuadratura(params.lineas);
    if (!cuadre.cuadrado) throw UnprocessableEntityError(`Comprobante descuadrado: Debe ${cuadre.totalDebe} != Haber ${cuadre.totalHaber}`);

    for (const l of params.lineas) {
      const c = await this.deps.contabilidad.buscarCuentaPorId(l.cuentaId);
      if (!c) throw NotFoundError(`Cuenta contable ID ${l.cuentaId} no encontrada`);
      if (!c.aceptaMovimiento) throw UnprocessableEntityError(`La cuenta ${c.codigo} - ${c.nombre} no es imputable.`);
    }

    const nro = generarNumeroComprobante(params.tipo, Date.now() % 1000000, gestion.anio);
    const asiento = await this.deps.contabilidad.crearComprobante({
      sucursalId: params.sucursalId,
      gestionId: gestion.id,
      usuarioId: usuarioId ?? null,
      nroComprobante: nro,
      fechaContable: fecha,
      tipo: params.tipo,
      origen: 'MANUAL',
      glosa: params.glosa,
      totalDebe: cuadre.totalDebe,
      totalHaber: cuadre.totalHaber,
      detalles: params.lineas,
    });
    this.deps.log.info({ asientoId: asiento.id, nroComprobante: asiento.nroComprobante, total: asiento.totalDebe }, 'Comprobante manual creado');
    await this.deps.bitacora.registrar({ usuarioId, accion: 'CREAR_COMPROBANTE_CONTABLE', entidad: 'ASIENTO_CONTABLE', entidadId: String(asiento.id), detalle: { nro } });
    return asiento;
  }

  async buscarComprobantePorId(id: number): Promise<AsientoContableDTO> {
    const a = await this.deps.contabilidad.buscarComprobantePorId(id);
    if (!a) throw NotFoundError('Comprobante contable no encontrado');
    return a;
  }

  async listarComprobantes(filtro: FiltroComprobantes): Promise<AsientoContableDTO[]> {
    return this.deps.contabilidad.listarComprobantes(filtro);
  }

  private async resolverLineasPlan(plan: PlanAsientoResultado): Promise<{ cuentaId: number; debe: number; haber: number; glosaLinea?: string }[]> {
    const lineas: { cuentaId: number; debe: number; haber: number; glosaLinea?: string }[] = [];
    for (const l of plan.lineas) {
      const c = await this.deps.contabilidad.buscarCuentaPorCodigo(l.codigoCuenta);
      if (!c) throw NotFoundError(`Cuenta contable oficial requerida ${l.codigoCuenta} no encontrada.`);
      lineas.push({ cuentaId: c.id, debe: l.debe, haber: l.haber, glosaLinea: l.glosaLinea });
    }
    return lineas;
  }

  private async ejecutarPlanEvento(p: {
    evId: number; sucursalId: number; fecha: Date; plan: PlanAsientoResultado; origen: string; refId: string; correlativo: number;
  }): Promise<AsientoContableDTO> {
    const gestion = await this.validarGestionAbierta(p.fecha);
    const lineas = await this.resolverLineasPlan(p.plan);
    const nro = generarNumeroComprobante(p.plan.tipo, p.correlativo, gestion.anio);
    const asiento = await this.deps.contabilidad.crearComprobante({
      sucursalId: p.sucursalId, gestionId: gestion.id, nroComprobante: nro, fechaContable: p.fecha,
      tipo: p.plan.tipo, origen: p.origen, referenciaId: p.refId, glosa: p.plan.glosa,
      totalDebe: p.plan.totalDebe, totalHaber: p.plan.totalHaber, detalles: lineas,
    });
    await this.deps.contabilidad.marcarEventoProcesado(p.evId, asiento.id);
    return asiento;
  }

  async procesarEventoVenta(evento: VentaEvento): Promise<AsientoContableDTO> {
    const ev =
      (await this.deps.contabilidad.buscarEventoPendiente?.('venta.confirmada', `venta:${evento.ventaId}`)) ??
      (await this.deps.contabilidad.registrarEventoPendiente({ tipoEvento: 'venta.confirmada', origenId: `venta:${evento.ventaId}`, sucursalId: evento.sucursalId, payload: evento }));
    try {
      const plan = planificarAsientoVenta(evento);
      const asiento = await this.ejecutarPlanEvento({ evId: ev.id, sucursalId: evento.sucursalId, fecha: new Date(evento.fecha), plan, origen: 'VENTA', refId: `venta:${evento.ventaId}`, correlativo: evento.ventaId });
      this.deps.log.info({ ventaId: evento.ventaId, asientoId: asiento.id, nro: asiento.nroComprobante }, 'Asiento contable de venta generado con éxito');
      return asiento;
    } catch (err) {
      this.deps.log.error({ err, ventaId: evento.ventaId, nroFactura: evento.nroFactura }, 'Descuadre o falla al generar asiento contable de venta');
      await this.deps.contabilidad.marcarEventoError(ev.id, err instanceof Error ? err.message : String(err));
      throw err;
    }
  }

  async procesarEventoAnulacionVenta(evento: VentaEvento): Promise<AsientoContableDTO> {
    const ev =
      (await this.deps.contabilidad.buscarEventoPendiente?.('venta.anulada', `anulacion:${evento.ventaId}`)) ??
      (await this.deps.contabilidad.registrarEventoPendiente({ tipoEvento: 'venta.anulada', origenId: `anulacion:${evento.ventaId}`, sucursalId: evento.sucursalId, payload: evento }));
    try {
      const plan = planificarAsientoVentaAnulada(evento);
      const asiento = await this.ejecutarPlanEvento({ evId: ev.id, sucursalId: evento.sucursalId, fecha: new Date(evento.fecha), plan, origen: 'ANULACION_VENTA', refId: `venta:${evento.ventaId}`, correlativo: Date.now() % 1000000 });
      this.deps.log.info({ ventaId: evento.ventaId, asientoId: asiento.id }, 'Asiento inverso de anulación generado');
      return asiento;
    } catch (err) {
      this.deps.log.error({ err, ventaId: evento.ventaId }, 'Falla al generar asiento inverso de anulación');
      await this.deps.contabilidad.marcarEventoError(ev.id, err instanceof Error ? err.message : String(err));
      throw err;
    }
  }

  async procesarEventoCompra(evento: CompraRecibida): Promise<AsientoContableDTO> {
    const ev =
      (await this.deps.contabilidad.buscarEventoPendiente?.('compra.recibida', `compra:${evento.ordenId}`)) ??
      (await this.deps.contabilidad.registrarEventoPendiente({ tipoEvento: 'compra.recibida', origenId: `compra:${evento.ordenId}`, sucursalId: evento.sucursalId, payload: evento }));
    try {
      const plan = planificarAsientoCompra({ numeroOrden: evento.numero, total: evento.total });
      const asiento = await this.ejecutarPlanEvento({ evId: ev.id, sucursalId: evento.sucursalId, fecha: new Date(evento.fecha), plan, origen: 'COMPRA', refId: `orden:${evento.ordenId}`, correlativo: evento.ordenId });
      this.deps.log.info({ ordenId: evento.ordenId, asientoId: asiento.id }, 'Asiento contable de compra generado');
      return asiento;
    } catch (err) {
      this.deps.log.error({ err, ordenId: evento.ordenId }, 'Falla al generar asiento contable de compra');
      await this.deps.contabilidad.marcarEventoError(ev.id, err instanceof Error ? err.message : String(err));
      throw err;
    }
  }

  private async resolverFiltroGestion(filtro: FiltroComprobantes): Promise<FiltroComprobantes> {
    if (!filtro.gestionId || filtro.gestionId <= 1900) return filtro;
    const g = await this.deps.contabilidad.listarGestiones();
    const match = g.find((x) => x.anio === filtro.gestionId);
    return match ? { ...filtro, gestionId: match.id } : filtro;
  }

  async obtenerBalanceComprobacion(filtro: FiltroComprobantes, formato: FormatoExportacion = 'json') {
    const f = await this.resolverFiltroGestion(filtro);
    const whereAsiento = { estado: 'VALIDO', ...(f.sucursalId ? { sucursalId: f.sucursalId } : {}), ...(f.gestionId ? { gestionId: f.gestionId } : {}) };
    const sumasRaw = await this.deps.contabilidad.obtenerSumasCuentas(whereAsiento);
    const lineas: LineaBalanceComprobacionDTO[] = sumasRaw.map((r) => {
      const s = calcularSaldoCuenta(r.tipo, r.sumaDebe, r.sumaHaber);
      return { cuentaId: r.cuentaId, codigo: r.codigo, nombre: r.nombre, tipo: r.tipo, nivel: r.nivel, sumaDebe: s.sumaDebe, sumaHaber: s.sumaHaber, saldoDeudor: s.saldoDeudor, saldoAcreedor: s.saldoAcreedor };
    });
    return generarBalanceComprobacion(lineas, formato);
  }

  async obtenerLibroDiario(filtro: FiltroComprobantes, formato: FormatoExportacion = 'json') {
    const f = await this.resolverFiltroGestion(filtro);
    return generarLibroDiario(await this.deps.contabilidad.listarComprobantes(f), formato);
  }

  async obtenerLibroMayor(filtro: FiltroComprobantes, formato: FormatoExportacion = 'json') {
    const f = await this.resolverFiltroGestion(filtro);
    return armarLibroMayor(this.deps.contabilidad, f, formato);
  }

  async obtenerBalanceGeneral(filtro: FiltroComprobantes, formato: FormatoExportacion = 'json') {
    const bg = armarBalanceGeneral((await this.obtenerBalanceComprobacion(filtro, 'json')) as LineaBalanceComprobacionDTO[]);
    const anio = (filtro.gestionId && filtro.gestionId > 1900) ? filtro.gestionId : 2026;
    return exportarBalanceGeneral(bg, anio, formato);
  }

  async obtenerEstadoResultados(filtro: FiltroComprobantes, formato: FormatoExportacion = 'json') {
    const er = armarEstadoResultados((await this.obtenerBalanceComprobacion(filtro, 'json')) as LineaBalanceComprobacionDTO[]);
    const anio = (filtro.gestionId && filtro.gestionId > 1900) ? filtro.gestionId : 2026;
    return exportarEstadoResultados(er, anio, formato);
  }

  async obtenerFlujoCaja(filtro: FiltroComprobantes, formato: FormatoExportacion = 'json') {
    const fc = armarFlujoCaja((await this.obtenerBalanceComprobacion(filtro, 'json')) as LineaBalanceComprobacionDTO[]);
    const anio = (filtro.gestionId && filtro.gestionId > 1900) ? filtro.gestionId : 2026;
    return exportarFlujoCaja(fc, anio, formato);
  }

  async obtenerPresupuestos(gestionId: number) { return this.avanzada.obtenerPresupuestos(gestionId); }

  async guardarPresupuesto(data: { gestionId: number; cuentaId: number; sucursalId?: number | null; periodo: string; montoPresupuestado: number }, usuarioId?: number) {
    return this.avanzada.guardarPresupuesto(data, usuarioId);
  }

  async obtenerEjecucionPresupuestaria(gestionId: number) {
    return this.avanzada.obtenerEjecucionPresupuestaria(gestionId);
  }

  async obtenerIndicadores(gestionId?: number, sucursalId?: number) {
    return this.avanzada.obtenerIndicadores(gestionId, sucursalId);
  }

  async listarEventosPendientes(filtro?: { estado?: string }) { return this.deps.contabilidad.listarEventosPendientes(filtro); }

  async reprocesarEventosError(): Promise<{ procesados: number; fallidos: number }> {
    const eventos = await this.deps.contabilidad.listarEventosPendientes({ estado: 'ERROR' });
    let procesados = 0;
    let fallidos = 0;
    for (const ev of eventos) {
      try {
        if (ev.tipoEvento === 'venta.confirmada') {
          await this.procesarEventoVenta(ev.payload as VentaEvento);
          procesados++;
        } else if (ev.tipoEvento === 'venta.anulada') {
          await this.procesarEventoAnulacionVenta(ev.payload as VentaEvento);
          procesados++;
        } else if (ev.tipoEvento === 'compra.recibida') {
          await this.procesarEventoCompra(ev.payload as CompraRecibida);
          procesados++;
        }
      } catch (err) {
        fallidos++;
        this.deps.log.warn({ err, eventoId: ev.id }, 'Fallo al reprocesar evento outbox en estado ERROR');
      }
    }
    return { procesados, fallidos };
  }

  async obtenerMovimientosCuenta(cuentaId: number, filtro?: { gestionId?: number; sucursalId?: number }) {
    return this.avanzada.obtenerMovimientosCuenta(cuentaId, filtro);
  }

  async simularLiquidacionTributaria(filtro: {
    gestionId?: number;
    sucursalId?: number;
    periodo?: string;
    ventasBrutas?: number;
    comprasBrutas?: number;
    saldoCreditoAnterior?: number;
    saldoIueDisponible?: number;
  }) {
    return this.avanzada.simularLiquidacionTributaria(filtro);
  }

  async obtenerPuntoEquilibrio(query?: { alquiler?: number; sueldos?: number; servicios?: number; segurosSoftware?: number }) {
    return this.avanzada.obtenerPuntoEquilibrio(query);
  }

  async obtenerDuPontYCCC(filtro: { gestionId?: number; sucursalId?: number }) {
    return this.avanzada.obtenerDuPontYCCC(filtro);
  }

  async procesarBajaPorVencimiento(data: {
    sucursalId: number; notarioNombre: string; notarioNumero: string; motivo: string;
    lotes: { medicamentoId: number; codigoMedicamento: string; nombreMedicamento: string; nroLote: string; fechaVencimiento: string; cantidad: number; costoUnitario: number }[];
  }, usuarioId?: number) {
    return this.avanzada.procesarBajaPorVencimiento(data, usuarioId);
  }

  async procesarDepreciacionMensual(data: { sucursalId: number; periodo: string; valorActivo?: number }, usuarioId?: number) {
    return this.avanzada.procesarDepreciacionMensual(data, usuarioId);
  }
}
