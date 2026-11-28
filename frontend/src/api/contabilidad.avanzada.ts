import { apiGet, apiPost } from './client';
import type { ComprobanteContable, CuentaContable } from './contabilidad';

export interface MovimientoMayorItem {
  asientoId: number;
  nroComprobante: string;
  fechaContable: string;
  glosa: string;
  debe: number;
  haber: number;
  saldoAcumulado: number;
}

export interface MovimientosCuentaResponse {
  cuenta: CuentaContable;
  sumaDebe: number;
  sumaHaber: number;
  saldoActual: number;
  tipoSaldo: 'DEUDOR' | 'ACREEDOR';
  movimientos: MovimientoMayorItem[];
}

export interface SimulacionTributaria {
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

export interface PuntoEquilibrioData {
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

export interface DuPontData {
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

export interface CicloEfectivoCCCData {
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

export interface DuPontYCCCResponse {
  dupont: DuPontData;
  ccc: CicloEfectivoCCCData;
}

export interface LoteBajaPayload {
  medicamentoId: number;
  codigoMedicamento: string;
  nombreMedicamento: string;
  nroLote: string;
  fechaVencimiento: string;
  cantidad: number;
  costoUnitario: number;
}

export interface ActaNotarialDestruccion {
  nroActa: string;
  fechaHoraEmision: string;
  sucursalId: number;
  sucursalNombre: string;
  notarioNombre: string;
  notarioNumero: string;
  motivoBaja: string;
  normativaLegal: string;
  lotesDestruidos: (LoteBajaPayload & { costoTotal: number })[];
  costoTotalPerdidaBs: number;
  asientoContableId: number;
  nroComprobante: string;
  hashIntegridadHmac: string;
}

export interface DepreciacionActivoResponse {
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

export const obtenerMovimientosCuenta = (id: number, p?: { gestionId?: number; sucursalId?: number }) =>
  apiGet<MovimientosCuentaResponse>(`/contabilidad/cuentas/${id}/movimientos`, p);

export const simularLiquidacionTributaria = (p?: {
  gestionId?: number;
  sucursalId?: number;
  periodo?: string;
  ventasBrutas?: number;
  comprasBrutas?: number;
  saldoCreditoAnterior?: number;
  saldoIueDisponible?: number;
}) => apiGet<SimulacionTributaria>('/contabilidad/tributaria/simulacion', p);

export const obtenerPuntoEquilibrio = (p?: {
  alquiler?: number;
  sueldos?: number;
  servicios?: number;
  segurosSoftware?: number;
}) => apiGet<PuntoEquilibrioData>('/contabilidad/finanzas/punto-equilibrio', p);

export const obtenerDuPontYCCC = (p?: { gestionId?: number; sucursalId?: number }) =>
  apiGet<DuPontYCCCResponse>('/contabilidad/finanzas/dupont-ccc', p);

export const procesarBajaPorVencimiento = (c: {
  sucursalId: number;
  notarioNombre: string;
  notarioNumero: string;
  motivo: string;
  lotes: LoteBajaPayload[];
}) => apiPost<{ asiento: ComprobanteContable; acta: ActaNotarialDestruccion }>('/contabilidad/bajas-vencimiento', c);

export const procesarDepreciacionMensual = (c: {
  sucursalId: number;
  periodo: string;
  valorActivo?: number;
}) => apiPost<DepreciacionActivoResponse>('/contabilidad/depreciacion-mensual', c);
