import { apiGet, apiPost } from './client';
import {
  mapearMayorRaw,
  normalizarAsientos,
  normalizarBalanceComprobacion,
  normalizarLibroDiario,
  type MayorCuentaRaw,
} from './contabilidad.normalizadores';

export type TipoCuenta = 'ACTIVO' | 'PASIVO' | 'PATRIMONIO' | 'INGRESO' | 'EGRESO';
export type TipoComprobante = 'INGRESO' | 'EGRESO' | 'TRASPASO';
export type EstadoComprobante = 'VIGENTE' | 'ANULADO';

export interface CuentaContable {
  id?: number;
  codigo: string;
  nombre: string;
  tipo: TipoCuenta;
  nivel: number;
  codigoPadre: string | null;
  aceptaMovimiento?: boolean;
  imputable: boolean;
  estado: 'ACTIVA' | 'INACTIVA';
}

export interface GestionContable {
  id: number;
  anio: number;
  fechaInicio: string;
  fechaFin: string;
  estado: 'ABIERTA' | 'CERRADA';
  cerradaEn: string | null;
}

export interface DetalleAsientoItem {
  id?: number;
  cuentaCodigo: string;
  cuentaNombre?: string;
  concepto: string;
  debe: number;
  haber: number;
}

export interface ComprobanteContable {
  id: number;
  nroComprobante: string;
  tipo: TipoComprobante;
  gestionId: number;
  sucursalId: number | null;
  sucursalNombre?: string | null;
  fecha: string;
  glosa: string;
  totalDebe: number;
  totalHaber: number;
  estado: EstadoComprobante;
  origenTipo: string;
  origenId: number | null;
  motivoAnulacion: string | null;
  detalles: DetalleAsientoItem[];
}

export interface LibroDiarioResumen {
  gestionId: number;
  totalDebe: number;
  totalHaber: number;
  asientos: ComprobanteContable[];
}

export interface MovimientoMayor {
  asientoId: number;
  nroComprobante: string;
  fecha: string;
  glosa: string;
  debe: number;
  haber: number;
  saldo: number;
}

export interface LibroMayorResumen {
  cuenta: CuentaContable;
  movimientos: MovimientoMayor[];
  totalDebe: number;
  totalHaber: number;
  saldoFinal: number;
}

export interface FilaBalanceComprobacion {
  codigo: string;
  nombre: string;
  nivel: number;
  totalDebe: number;
  totalHaber: number;
  saldoDeudor: number;
  saldoAcreedor: number;
}

export interface BalanceComprobacionResumen {
  gestionId: number;
  filas: FilaBalanceComprobacion[];
  totalDebe: number;
  totalHaber: number;
  totalDeudor: number;
  totalAcreedor: number;
  cuadrado: boolean;
}

export interface SeccionBalance {
  titulo: string;
  cuentas: { codigo: string; nombre: string; saldo: number }[];
  total: number;
}

export interface BalanceGeneral {
  gestionId?: number;
  activo?: SeccionBalance;
  pasivo?: SeccionBalance;
  patrimonio?: SeccionBalance | { codigo: string; nombre: string; saldo: number }[];
  activoCorriente?: { codigo: string; nombre: string; saldo: number }[];
  activoNoCorriente?: { codigo: string; nombre: string; saldo: number }[];
  totalActivoCorriente?: number;
  totalActivoNoCorriente?: number;
  totalActivo: number;
  pasivoCorriente?: { codigo: string; nombre: string; saldo: number }[];
  pasivoNoCorriente?: { codigo: string; nombre: string; saldo: number }[];
  totalPasivoCorriente?: number;
  totalPasivoNoCorriente?: number;
  totalPasivo?: number;
  totalPatrimonio?: number;
  totalPasivoYPatrimonio: number;
  diferencia: number;
  cuadrado: boolean;
  resultadoEjercicio: number;
}

export interface EstadoResultados {
  gestionId?: number;
  ingresosOperativos: number;
  costoVentas: number;
  utilidadBruta: number;
  gastosOperativos: number;
  utilidadOperativa: number;
  impuestoIT?: number;
  provisionIUE?: number;
  iueEstimado?: number;
  utilidadNeta: number;
}

export interface FlujoCaja {
  gestionId?: number;
  entradasOperativas?: number;
  salidasOperativas?: number;
  flujoOperativoNeto?: number;
  saldoInicialCaja?: number;
  saldoFinalCaja?: number;
  entradasEfectivo?: number;
  salidasEfectivo?: number;
  flujoNeto?: number;
  saldoEfectivo?: number;
}

export interface PresupuestoItem {
  id: number;
  gestionId: number;
  cuentaCodigo: string;
  mes: number;
  montoPresupuestado: number;
  cuenta?: CuentaContable;
}

export interface EjecucionItem {
  cuentaCodigo: string;
  cuentaNombre: string;
  presupuestado: number;
  ejecutado: number;
  desvio: number;
  porcentajeEjecucion: number;
}

export interface IndicadoresFinancieros {
  liquidezCorriente: number | null;
  capitalDeTrabajo: number;
  margenNeto: number | null;
  endeudamientoTotal: number | null;
  roe: number | null;
  roa: number | null;
}

export const listarCuentas = async (p?: { tipo?: string; nivel?: number; imputable?: boolean }) => {
  const lista = await apiGet<CuentaContable[]>(
    '/contabilidad/cuentas',
    p ? { tipo: p.tipo, nivel: p.nivel, ...(p.imputable !== undefined && { imputable: String(p.imputable) }) } : undefined,
  );
  return lista.map((c) => ({
    ...c,
    imputable: Boolean(c.aceptaMovimiento ?? c.imputable ?? (c.nivel === 5)),
  }));
};

export const crearCuenta = (c: { codigo: string; nombre: string; tipo: TipoCuenta; nivel: number; codigoPadre?: string; imputable?: boolean }) =>
  apiPost<CuentaContable>('/contabilidad/cuentas', c);

export const listarGestiones = () => apiGet<GestionContable[]>('/contabilidad/gestiones');

export const crearGestion = (c: { anio: number; fechaInicio: string; fechaFin: string }) =>
  apiPost<GestionContable>('/contabilidad/gestiones', c);

export const cerrarGestion = (id: number) => apiPost<{ id: number; estado: string }>(`/contabilidad/gestiones/${id}/cerrar`);

export const listarComprobantes = async (p?: { tipo?: string; gestionId?: number; estado?: string }) => {
  const r = await apiGet<ComprobanteContable[]>('/contabilidad/comprobantes', p);
  return normalizarAsientos(r || []);
};

export const obtenerComprobante = async (id: number): Promise<ComprobanteContable> => {
  const r = await apiGet<ComprobanteContable>(`/contabilidad/comprobantes/${id}`);
  return normalizarAsientos([r])[0] as ComprobanteContable;
};

export const crearComprobante = (c: {
  tipo: TipoComprobante;
  gestionId: number;
  fecha: string;
  glosa: string;
  sucursalId?: number;
  detalles: { cuentaCodigo: string; concepto: string; debe: number; haber: number }[];
}) => apiPost<ComprobanteContable>('/contabilidad/comprobantes', c);

export const anularComprobante = (id: number, motivo: string) =>
  apiPost<ComprobanteContable>(`/contabilidad/comprobantes/${id}/anular`, { motivo });

export const obtenerLibroDiario = async (p?: { gestionId?: number; desde?: string; hasta?: string }): Promise<LibroDiarioResumen> => {
  const r = await apiGet<LibroDiarioResumen | ComprobanteContable[]>('/contabilidad/libro-diario', p);
  return normalizarLibroDiario(r, p?.gestionId);
};

export const obtenerLibroMayor = async (p: { cuentaCodigo: string; gestionId?: number; desde?: string; hasta?: string }): Promise<LibroMayorResumen> => {
  const r = await apiGet<LibroMayorResumen | MayorCuentaRaw[]>('/contabilidad/libro-mayor', p);
  if (Array.isArray(r)) {
    const c = r.find((x) => x.codigo === p.cuentaCodigo) ?? r[0];
    return mapearMayorRaw(c, p.cuentaCodigo);
  }
  return {
    cuenta: r.cuenta,
    movimientos: r.movimientos ?? [],
    totalDebe: r.totalDebe ?? 0,
    totalHaber: r.totalHaber ?? 0,
    saldoFinal: r.saldoFinal ?? 0,
  };
};

export const obtenerBalanceComprobacion = async (p?: { gestionId?: number; nivel?: number }): Promise<BalanceComprobacionResumen> => {
  const r = await apiGet<BalanceComprobacionResumen | (FilaBalanceComprobacion & { sumaDebe?: number; sumaHaber?: number })[]>('/contabilidad/balance-comprobacion', p);
  return normalizarBalanceComprobacion(r, p?.gestionId);
};

export const obtenerBalanceGeneral = (p?: { gestionId?: number }) =>
  apiGet<BalanceGeneral>('/contabilidad/balance-general', p);

export const obtenerEstadoResultados = (p?: { gestionId?: number }) =>
  apiGet<EstadoResultados>('/contabilidad/estado-resultados', p);

export const obtenerFlujoCaja = (p?: { gestionId?: number }) =>
  apiGet<FlujoCaja>('/contabilidad/flujo-caja', p);

export const listarPresupuestos = (p?: { gestionId?: number }) =>
  apiGet<PresupuestoItem[]>('/contabilidad/presupuestos', p);

export const guardarPresupuesto = (c: { gestionId: number; cuentaCodigo: string; mes: number; montoPresupuestado: number }) =>
  apiPost<PresupuestoItem>('/contabilidad/presupuestos', c);

export const obtenerEjecucionPresupuestaria = (p?: { gestionId?: number; mes?: number }) =>
  apiGet<EjecucionItem[]>('/contabilidad/ejecucion-presupuestaria', p);

export const obtenerIndicadores = (p?: { gestionId?: number }) =>
  apiGet<IndicadoresFinancieros>('/contabilidad/indicadores', p);

export const listarEventosPendientes = () =>
  apiGet<{ total: number; eventos: unknown[] }>('/contabilidad/eventos-pendientes');

export const procesarEventosPendientes = () =>
  apiPost<{ procesados: number; errores: number }>('/contabilidad/eventos-pendientes/procesar');

export * from './contabilidad.avanzada';

