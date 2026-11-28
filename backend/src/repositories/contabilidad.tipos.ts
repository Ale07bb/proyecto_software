import type { FechaIso } from '../shared/fechas.js';

export interface CuentaContableDTO {
  id: number;
  codigo: string;
  nombre: string;
  nivel: number;
  tipo: 'ACTIVO' | 'PASIVO' | 'PATRIMONIO' | 'INGRESO' | 'GASTO';
  padreId: number | null;
  padreCodigo?: string | null;
  aceptaMovimiento: boolean;
  imputable: boolean;
  estado: string;
}

export interface GestionContableDTO {
  id: number;
  anio: number;
  fechaInicio: FechaIso;
  fechaFin: FechaIso;
  estado: 'ABIERTA' | 'CERRADA';
  fechaCierre: Date | null;
  cerradaPor: number | null;
}

export interface DetalleAsientoDTO {
  id: number;
  asientoId: number;
  cuentaId: number;
  cuentaCodigo: string;
  cuentaNombre: string;
  cuentaTipo: string;
  debe: number;
  haber: number;
  glosaLinea: string | null;
}

export interface AsientoContableDTO {
  id: number;
  nroComprobante: string;
  fechaContable: FechaIso;
  tipo: 'INGRESO' | 'EGRESO' | 'TRASPASO';
  origen: string;
  referenciaId: string | null;
  glosa: string;
  totalDebe: number;
  totalHaber: number;
  estado: string;
  sucursalId: number;
  sucursalNombre: string;
  gestionId: number | null;
  detalles: DetalleAsientoDTO[];
}

export interface LineaNuevoAsiento {
  cuentaId: number;
  debe: number;
  haber: number;
  glosaLinea?: string;
}

export interface NuevoAsientoContable {
  sucursalId: number;
  gestionId?: number | null;
  usuarioId?: number | null;
  nroComprobante: string;
  fechaContable: Date;
  tipo: 'INGRESO' | 'EGRESO' | 'TRASPASO';
  origen?: string;
  referenciaId?: string | null;
  glosa: string;
  totalDebe: number;
  totalHaber: number;
  detalles: LineaNuevoAsiento[];
}

export interface FiltroComprobantes {
  sucursalId?: number;
  gestionId?: number;
  tipo?: string;
  fechaInicio?: Date;
  fechaFin?: Date;
  limite?: number;
}

export interface MovimientoCuentaRaw {
  cuentaId: number;
  asientoId: number;
  nroComprobante: string;
  fechaContable: Date;
  glosa: string;
  debe: number;
  haber: number;
}

export interface SumasCuentaRaw {
  cuentaId: number;
  codigo: string;
  nombre: string;
  tipo: string;
  nivel: number;
  sumaDebe: number;
  sumaHaber: number;
}

export interface LineaBalanceComprobacionDTO {
  cuentaId: number;
  codigo: string;
  nombre: string;
  tipo: string;
  nivel: number;
  sumaDebe: number;
  sumaHaber: number;
  saldoDeudor: number;
  saldoAcreedor: number;
}

export interface MayorMovimientoDTO {
  asientoId: number;
  nroComprobante: string;
  fechaContable: string;
  glosa: string;
  debe: number;
  haber: number;
  saldoAcumulado: number;
}

export interface MayorCuentaDTO {
  cuentaId: number;
  codigo: string;
  nombre: string;
  tipo: string;
  sumaDebe: number;
  sumaHaber: number;
  saldoDeudor: number;
  saldoAcreedor: number;
  movimientos: MayorMovimientoDTO[];
}

export interface PresupuestoDTO {
  id: number;
  gestionId: number;
  cuentaId: number;
  cuentaCodigo: string;
  cuentaNombre: string;
  sucursalId: number | null;
  periodo: string;
  montoPresupuestado: number;
}

export interface SimulacionTributariaDTO {
  periodo: string;
  ventasBrutas: number;
  debitoFiscal: number;
  comprasBrutas: number;
  creditoFiscal: number;
  saldoIvaPeriodo: number;
  saldoFavorFisco: number;
  saldoFavorContribuyente: number;
  saldoCreditoAnterior: number;
  saldoCreditoSiguienteMes: number;
  ivaPagar: number;
  ingresosBrutosIT: number;
  itBruto: number;
  saldoIueDisponible: number;
  iueCompensado: number;
  itEfectivoPagar: number;
  saldoIueRemanente: number;
  totalTributosEfectivoPagar: number;
}

export interface LineaProductoPuntoEquilibrio {
  linea: string;
  precioVenta: number;
  costoVariable: number;
  margenContribucionUnitario: number;
  margenPorcentaje: number;
  pesoMezcla: number;
  unidadesEquilibrio: number;
  ventasEquilibrioBs: number;
}

export interface PuntoEquilibrioDTO {
  costosFijosDetalle: {
    alquiler: number;
    sueldos: number;
    servicios: number;
    segurosSoftware: number;
    total: number;
  };
  margenContribucionPonderado: number;
  precioPonderado: number;
  costoVariablePonderado: number;
  puntoEquilibrioUnidades: number;
  puntoEquilibrioBs: number;
  lineas: LineaProductoPuntoEquilibrio[];
  analisisSensibilidad: {
    lineaOptimizada: string;
    incrementoMix: number;
    nuevoPuntoEquilibrioUnidades: number;
    nuevoPuntoEquilibrioBs: number;
    ahorroUnidades: number;
    ahorroBs: number;
  };
}

export interface DuPontDTO {
  margenNeto: number;
  rotacionActivos: number;
  multiplicadorApalancamiento: number;
  roe: number;
  roa: number;
  utilidadNeta: number;
  ventasTotales: number;
  activoTotal: number;
  patrimonioTotal: number;
}

export interface CicloEfectivoCCCDTO {
  dioDias: number;
  dsoDias: number;
  dpoDias: number;
  cccDias: number;
  estadoDiagnostico: 'OPTIMO' | 'ADECUADO' | 'CRITICO';
  inventarioPromedio: number;
  costoVentas: number;
  cuentasPorCobrar: number;
  cuentasPorPagar: number;
  comprasTotales: number;
}

export interface DuPontYCCCDTO {
  dupont: DuPontDTO;
  ccc: CicloEfectivoCCCDTO;
}

export interface LoteBajaItem {
  medicamentoId: number;
  codigoMedicamento: string;
  nombreMedicamento: string;
  nroLote: string;
  fechaVencimiento: string;
  cantidad: number;
  costoUnitario: number;
  costoTotal: number;
}

export interface ActaNotarialDestruccionDTO {
  nroActa: string;
  fechaHoraEmision: string;
  sucursalId: number;
  sucursalNombre: string;
  notarioNombre: string;
  notarioNumero: string;
  motivoBaja: string;
  normativaLegal: string;
  lotesDestruidos: LoteBajaItem[];
  costoTotalPerdidaBs: number;
  asientoContableId: number;
  nroComprobante: string;
  hashIntegridadHmac: string;
}

export interface DepreciacionActivoDTO {
  asientoId: number;
  nroComprobante: string;
  periodo: string;
  valorActivoHistorico: number;
  alicuotaAnual: number;
  mesesVidaUtil: number;
  cuotaMensualDepreciacion: number;
  cuentaGasto: string;
  cuentaContraActivo: string;
}

export interface EventoPendienteDTO {
  id: number;
  tipoEvento: string;
  origenId: string;
  sucursalId: number;
  payload: unknown;
  estado: string;
  asientoId: number | null;
  errorDetalle: string | null;
  creadoEn: Date;
}

export interface ContabilidadRepository {
  listarCuentas(): Promise<CuentaContableDTO[]>;
  buscarCuentaPorCodigo(codigo: string): Promise<CuentaContableDTO | null>;
  buscarCuentaPorId(id: number): Promise<CuentaContableDTO | null>;
  crearCuenta(data: { codigo: string; nombre: string; nivel: number; tipo: string; padreId?: number | null; aceptaMovimiento: boolean }): Promise<CuentaContableDTO>;
  actualizarCuenta(id: number, data: { nombre?: string; estado?: string }): Promise<CuentaContableDTO>;
  listarGestiones(): Promise<GestionContableDTO[]>;
  buscarGestionPorId(id: number): Promise<GestionContableDTO | null>;
  buscarGestionPorFecha(fecha: Date): Promise<GestionContableDTO | null>;
  crearGestion(data: { anio: number; fechaInicio: Date; fechaFin: Date }): Promise<GestionContableDTO>;
  cerrarGestion(id: number, cerradaPor: number): Promise<GestionContableDTO>;
  crearComprobante(asiento: NuevoAsientoContable): Promise<AsientoContableDTO>;
  buscarComprobantePorId(id: number): Promise<AsientoContableDTO | null>;
  listarComprobantes(filtro: FiltroComprobantes): Promise<AsientoContableDTO[]>;
  listarMovimientosMayor(cuentaId: number, whereAsiento: unknown): Promise<MovimientoCuentaRaw[]>;
  obtenerSumasCuentas(whereAsiento: unknown): Promise<SumasCuentaRaw[]>;
  listarPresupuestos(gestionId: number): Promise<PresupuestoDTO[]>;
  guardarPresupuesto(data: { gestionId: number; cuentaId: number; sucursalId?: number | null; periodo: string; montoPresupuestado: number }): Promise<PresupuestoDTO>;
  registrarEventoPendiente(data: { tipoEvento: string; origenId: string; sucursalId: number; payload: unknown }): Promise<EventoPendienteDTO>;
  buscarEventoPendiente?(tipoEvento: string, origenId: string): Promise<EventoPendienteDTO | null>;
  marcarEventoProcesado(id: number, asientoId: number): Promise<void>;
  marcarEventoError(id: number, error: string): Promise<void>;
  listarEventosPendientes(filtro?: { estado?: string }): Promise<EventoPendienteDTO[]>;
}
