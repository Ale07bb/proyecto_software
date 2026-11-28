import type { LineaBalanceComprobacionDTO, PresupuestoDTO } from '../repositories/contabilidad.tipos.js';
import { redondear2 } from './contabilidad.reglas.js';
import type { FormatoExportacion } from './contabilidad.exportador.js';
import {
  generarPdfBalanceGeneral,
  generarPdfEstadoResultados,
  generarPdfFlujoCaja,
} from '../utils/generador-pdf.js';

export interface BalanceGeneralDTO {
  activoCorriente: { codigo: string; nombre: string; saldo: number }[];
  activoNoCorriente: { codigo: string; nombre: string; saldo: number }[];
  totalActivoCorriente: number;
  totalActivoNoCorriente: number;
  totalActivo: number;
  pasivoCorriente: { codigo: string; nombre: string; saldo: number }[];
  pasivoNoCorriente: { codigo: string; nombre: string; saldo: number }[];
  totalPasivoCorriente: number;
  totalPasivoNoCorriente: number;
  totalPasivo: number;
  patrimonio: { codigo: string; nombre: string; saldo: number }[];
  resultadoEjercicio: number;
  totalPatrimonio: number;
  totalPasivoYPatrimonio: number;
  cuadrado: boolean;
  diferencia: number;
}

export interface EstadoResultadosDTO {
  ingresosOperativos: number;
  costoVentas: number;
  utilidadBruta: number;
  gastosOperativos: number;
  utilidadOperativa: number;
  iueEstimado: number;
  utilidadNeta: number;
}

export interface FlujoCajaDTO {
  entradasEfectivo: number;
  salidasEfectivo: number;
  flujoNeto: number;
  saldoEfectivo: number;
}

export interface EjecucionPresupuestoDTO {
  cuentaCodigo: string;
  cuentaNombre: string;
  periodo: string;
  presupuestado: number;
  ejecutado: number;
  porcentaje: number;
  desviacion: number;
}

const saldoNetoActivo = (c: LineaBalanceComprobacionDTO): number =>
  c.sumaDebe > 0 || c.sumaHaber > 0 ? redondear2(c.sumaDebe - c.sumaHaber) : c.saldoDeudor;

const saldoNetoPasivoPatrimonio = (c: LineaBalanceComprobacionDTO): number =>
  c.sumaDebe > 0 || c.sumaHaber > 0 ? redondear2(c.sumaHaber - c.sumaDebe) : c.saldoAcreedor;

const montoIngreso = (c: LineaBalanceComprobacionDTO): number => {
  if (c.tipo !== 'INGRESO' && !c.codigo.startsWith('4.')) return 0;
  return c.sumaDebe > 0 || c.sumaHaber > 0 ? c.sumaHaber - c.sumaDebe : c.saldoAcreedor;
};

const montoCosto = (c: LineaBalanceComprobacionDTO): number => {
  if (!c.codigo.startsWith('5.1')) return 0;
  return c.sumaDebe > 0 || c.sumaHaber > 0 ? c.sumaDebe - c.sumaHaber : c.saldoDeudor;
};

const montoGasto = (c: LineaBalanceComprobacionDTO): number => {
  const esGasto = c.codigo.startsWith('5.2') || (c.tipo === 'GASTO' && !c.codigo.startsWith('5.1'));
  if (!esGasto) return 0;
  return c.sumaDebe > 0 || c.sumaHaber > 0 ? c.sumaDebe - c.sumaHaber : c.saldoDeudor;
};

export const armarEstadoResultados = (cuentas: LineaBalanceComprobacionDTO[]): EstadoResultadosDTO => {
  const ingresosOperativos = redondear2(cuentas.reduce((acc, c) => acc + montoIngreso(c), 0));
  const costoVentas = redondear2(cuentas.reduce((acc, c) => acc + montoCosto(c), 0));
  const gastosOperativos = redondear2(cuentas.reduce((acc, c) => acc + montoGasto(c), 0));
  const utilidadBruta = redondear2(ingresosOperativos - costoVentas);
  const utilidadOperativa = redondear2(utilidadBruta - gastosOperativos);
  const iueEstimado = utilidadOperativa > 0 ? redondear2(utilidadOperativa * 0.25) : 0;
  const utilidadNeta = redondear2(utilidadOperativa - iueEstimado);
  return { ingresosOperativos, costoVentas, utilidadBruta, gastosOperativos, utilidadOperativa, iueEstimado, utilidadNeta };
};

export const armarBalanceGeneral = (cuentas: LineaBalanceComprobacionDTO[]): BalanceGeneralDTO => {
  const activoCorriente = cuentas
    .filter((c) => c.codigo.startsWith('1.1.') && saldoNetoActivo(c) !== 0)
    .map((c) => ({ codigo: c.codigo, nombre: c.nombre, saldo: saldoNetoActivo(c) }));
  const activoNoCorriente = cuentas
    .filter((c) => c.codigo.startsWith('1.2.') && saldoNetoActivo(c) !== 0)
    .map((c) => ({ codigo: c.codigo, nombre: c.nombre, saldo: saldoNetoActivo(c) }));
  const pasivoCorriente = cuentas
    .filter((c) => c.codigo.startsWith('2.1.') && saldoNetoPasivoPatrimonio(c) !== 0)
    .map((c) => ({ codigo: c.codigo, nombre: c.nombre, saldo: saldoNetoPasivoPatrimonio(c) }));
  const pasivoNoCorriente = cuentas
    .filter((c) => c.codigo.startsWith('2.2.') && saldoNetoPasivoPatrimonio(c) !== 0)
    .map((c) => ({ codigo: c.codigo, nombre: c.nombre, saldo: saldoNetoPasivoPatrimonio(c) }));
  const patrimonio = cuentas
    .filter((c) => c.codigo.startsWith('3.') && saldoNetoPasivoPatrimonio(c) !== 0)
    .map((c) => ({ codigo: c.codigo, nombre: c.nombre, saldo: saldoNetoPasivoPatrimonio(c) }));

  const totalActivoCorriente = redondear2(activoCorriente.reduce((a, b) => a + b.saldo, 0));
  const totalActivoNoCorriente = redondear2(activoNoCorriente.reduce((a, b) => a + b.saldo, 0));
  const totalActivo = redondear2(totalActivoCorriente + totalActivoNoCorriente);

  const totalPasivoCorriente = redondear2(pasivoCorriente.reduce((a, b) => a + b.saldo, 0));
  const totalPasivoNoCorriente = redondear2(pasivoNoCorriente.reduce((a, b) => a + b.saldo, 0));
  const totalPasivo = redondear2(totalPasivoCorriente + totalPasivoNoCorriente);

  const er = armarEstadoResultados(cuentas);
  const resultadoEjercicio = er.utilidadOperativa;
  const totalPatrimonio = redondear2(patrimonio.reduce((a, b) => a + b.saldo, 0) + resultadoEjercicio);
  const totalPasivoYPatrimonio = redondear2(totalPasivo + totalPatrimonio);
  const diferencia = redondear2(Math.abs(totalActivo - totalPasivoYPatrimonio));

  return {
    activoCorriente, activoNoCorriente, totalActivoCorriente, totalActivoNoCorriente, totalActivo,
    pasivoCorriente, pasivoNoCorriente, totalPasivoCorriente, totalPasivoNoCorriente, totalPasivo,
    patrimonio, resultadoEjercicio, totalPatrimonio, totalPasivoYPatrimonio,
    cuadrado: diferencia === 0, diferencia,
  };
};

export const armarFlujoCaja = (cuentas: LineaBalanceComprobacionDTO[]): FlujoCajaDTO => {
  const cajas = cuentas.filter((c) => c.codigo.startsWith('1.1.1.'));
  const entradas = redondear2(cajas.reduce((a, b) => a + b.sumaDebe, 0));
  const salidas = redondear2(cajas.reduce((a, b) => a + b.sumaHaber, 0));
  const flujoNeto = redondear2(entradas - salidas);
  const saldoEfectivo = redondear2(cajas.reduce((a, b) => a + b.saldoDeudor, 0));
  return { entradasEfectivo: entradas, salidasEfectivo: salidas, flujoNeto, saldoEfectivo };
};

const obtenerEjecutado = (c?: LineaBalanceComprobacionDTO): number => {
  if (!c) return 0;
  return c.tipo === 'INGRESO' ? c.saldoAcreedor : c.saldoDeudor;
};

export const compararPresupuesto = (presupuestos: PresupuestoDTO[], cuentas: LineaBalanceComprobacionDTO[]): EjecucionPresupuestoDTO[] => {
  const mapCuentas = new Map(cuentas.map((c) => [c.codigo, c]));
  return presupuestos.map((p) => {
    const c = mapCuentas.get(p.cuentaCodigo);
    const ejecutado = obtenerEjecutado(c);
    const porcentaje = p.montoPresupuestado > 0 ? redondear2((ejecutado / p.montoPresupuestado) * 100) : 0;
    return {
      cuentaCodigo: p.cuentaCodigo,
      cuentaNombre: p.cuentaNombre,
      periodo: p.periodo,
      presupuestado: p.montoPresupuestado,
      ejecutado,
      porcentaje,
      desviacion: redondear2(ejecutado - p.montoPresupuestado),
    };
  });
};

export const generarCsvBalanceGeneral = (bg: BalanceGeneralDTO, anio = 2026): string => {
  const lineas: string[] = [
    `\uFEFFBALANCE GENERAL GESTION ${anio}`,
    'FARMACORP S.A. - Expresado en Bolivianos (Bs) - Ley 843\n',
    'Codigo,Cuenta,Saldo (Bs)',
    '1. ACTIVO CORRIENTE',
    ...bg.activoCorriente.map((c) => `"${c.codigo}","${c.nombre}","${c.saldo.toFixed(2)}"`),
    `"","TOTAL ACTIVO CORRIENTE","${bg.totalActivoCorriente.toFixed(2)}"`,
    '1.2 ACTIVO NO CORRIENTE',
    ...bg.activoNoCorriente.map((c) => `"${c.codigo}","${c.nombre}","${c.saldo.toFixed(2)}"`),
    `"","TOTAL ACTIVO NO CORRIENTE","${bg.totalActivoNoCorriente.toFixed(2)}"`,
    `"","TOTAL ACTIVO","${bg.totalActivo.toFixed(2)}"`,
    '2. PASIVO CORRIENTE',
    ...bg.pasivoCorriente.map((c) => `"${c.codigo}","${c.nombre}","${c.saldo.toFixed(2)}"`),
    `"","TOTAL PASIVO CORRIENTE","${bg.totalPasivoCorriente.toFixed(2)}"`,
    '2.2 PASIVO NO CORRIENTE',
    ...bg.pasivoNoCorriente.map((c) => `"${c.codigo}","${c.nombre}","${c.saldo.toFixed(2)}"`),
    `"","TOTAL PASIVO","${bg.totalPasivo.toFixed(2)}"`,
    '3. PATRIMONIO NETO',
    ...bg.patrimonio.map((c) => `"${c.codigo}","${c.nombre}","${c.saldo.toFixed(2)}"`),
    `"3.2.1.01","Resultado del Ejercicio","${bg.resultadoEjercicio.toFixed(2)}"`,
    `"","TOTAL PATRIMONIO","${bg.totalPatrimonio.toFixed(2)}"`,
    `"","TOTAL PASIVO Y PATRIMONIO","${bg.totalPasivoYPatrimonio.toFixed(2)}"`,
    `"","ESTADO DE CUADRATURA","${bg.cuadrado ? 'CUADRADO' : 'DESCUADRADO'}"`,
    `"","DIFERENCIA AL CENTAVO","${bg.diferencia.toFixed(2)}"`,
  ];
  return `${lineas.join('\n')}\n`;
};

export const generarCsvEstadoResultados = (er: EstadoResultadosDTO, anio = 2026): string => {
  const lineas: string[] = [
    `\uFEFFESTADO DE RESULTADOS GESTION ${anio}`,
    'FARMACORP S.A. - Expresado en Bolivianos (Bs) - Ley 843\n',
    'Concepto,Monto (Bs)',
    `"1. INGRESOS OPERATIVOS (VENTAS NETAS)","${er.ingresosOperativos.toFixed(2)}"`,
    `"2. (-) COSTO DE VENTAS (MERCADERIA)","${er.costoVentas.toFixed(2)}"`,
    `"(=) UTILIDAD BRUTA EN VENTAS","${er.utilidadBruta.toFixed(2)}"`,
    `"3. (-) GASTOS OPERATIVOS","${er.gastosOperativos.toFixed(2)}"`,
    `"(=) UTILIDAD OPERATIVA ANTES DE IMPUESTOS","${er.utilidadOperativa.toFixed(2)}"`,
    `"4. (-) PROVISION IUE 25% (LEY 843)","${er.iueEstimado.toFixed(2)}"`,
    `"(=) UTILIDAD NETA DEL EJERCICIO","${er.utilidadNeta.toFixed(2)}"`,
  ];
  return `${lineas.join('\n')}\n`;
};

export const generarCsvFlujoCaja = (fc: FlujoCajaDTO, anio = 2026): string => {
  const lineas: string[] = [
    `\uFEFFESTADO DE FLUJO DE EFECTIVO GESTION ${anio}`,
    'FARMACORP S.A. - Expresado en Bolivianos (Bs) - Metodo Directo\n',
    'Concepto,Monto (Bs)',
    `"1. ENTRADAS DE EFECTIVO","${fc.entradasEfectivo.toFixed(2)}"`,
    `"2. (-) SALIDAS DE EFECTIVO","${fc.salidasEfectivo.toFixed(2)}"`,
    `"(=) FLUJO NETO OPERATIVO","${fc.flujoNeto.toFixed(2)}"`,
    `"(=) SALDO EFECTIVO Y EQUIVALENTES","${fc.saldoEfectivo.toFixed(2)}"`,
  ];
  return `${lineas.join('\n')}\n`;
};

export const exportarBalanceGeneral = (bg: BalanceGeneralDTO, anio = 2026, formato: FormatoExportacion = 'json') => {
  if (formato === 'json') return bg;
  if (formato === 'pdf') {
    return { tipoMime: 'application/pdf', nombreArchivo: `balance_general_${anio}.pdf`, contenido: generarPdfBalanceGeneral(bg, anio) };
  }
  return {
    tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=utf-8',
    nombreArchivo: `balance_general_${anio}.csv`,
    contenido: generarCsvBalanceGeneral(bg, anio),
  };
};

export const exportarEstadoResultados = (er: EstadoResultadosDTO, anio = 2026, formato: FormatoExportacion = 'json') => {
  if (formato === 'json') return er;
  if (formato === 'pdf') {
    return { tipoMime: 'application/pdf', nombreArchivo: `estado_de_resultados_${anio}.pdf`, contenido: generarPdfEstadoResultados(er, anio) };
  }
  return {
    tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=utf-8',
    nombreArchivo: `estado_de_resultados_${anio}.csv`,
    contenido: generarCsvEstadoResultados(er, anio),
  };
};

export const exportarFlujoCaja = (fc: FlujoCajaDTO, anio = 2026, formato: FormatoExportacion = 'json') => {
  if (formato === 'json') return fc;
  if (formato === 'pdf') {
    return { tipoMime: 'application/pdf', nombreArchivo: `flujo_de_caja_${anio}.pdf`, contenido: generarPdfFlujoCaja(fc, anio) };
  }
  return {
    tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=utf-8',
    nombreArchivo: `flujo_de_caja_${anio}.csv`,
    contenido: generarCsvFlujoCaja(fc, anio),
  };
};

