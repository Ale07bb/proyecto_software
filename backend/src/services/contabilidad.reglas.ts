import { ValidationError } from '../shared/errors.js';

export const CODIGOS_CUENTA = {
  CAJA: '1.1.1.01',
  BANCOS: '1.1.1.02',
  EXIGIBLE_COMERCIAL: '1.1.3.01',
  CREDITO_FISCAL_IVA: '1.1.3.02',
  INVENTARIO: '1.1.4.01',
  ACTIVO_FIJO: '1.2.1.01',
  DEPRECIACION_ACUMULADA: '1.2.1.02',
  PROVEEDORES: '2.1.1.01',
  DEBITO_FISCAL_IVA: '2.1.3.01',
  IT_POR_PAGAR: '2.1.3.02',
  CAPITAL_SOCIAL: '3.1.1.01',
  RESULTADOS_ACUMULADOS: '3.1.2.01',
  VENTAS_MEDICAMENTOS: '4.1.1.01',
  COSTO_VENTAS: '5.1.1.01',
  IT_GASTO: '5.2.1.05',
  PERDIDA_MERMAS: '5.2.1.06',
  DEPRECIACION_GASTO: '5.2.1.07',
} as const;

export interface LineaAsientoPlan {
  codigoCuenta: string;
  debe: number;
  haber: number;
  glosaLinea?: string;
}

export interface PlanAsientoResultado {
  tipo: 'INGRESO' | 'EGRESO' | 'TRASPASO';
  glosa: string;
  totalDebe: number;
  totalHaber: number;
  lineas: LineaAsientoPlan[];
}

export const redondear2 = (num: number): number => Math.round((num + Number.EPSILON) * 100) / 100;

export const generarNumeroComprobante = (tipo: 'INGRESO' | 'EGRESO' | 'TRASPASO', id: number, anio: number): string => {
  const PREFIJOS: Record<'INGRESO' | 'EGRESO' | 'TRASPASO', string> = { INGRESO: 'CI', EGRESO: 'CE', TRASPASO: 'CT' };
  const prefijo = PREFIJOS[tipo];
  return `${prefijo}-${anio}-${String(id).padStart(6, '0')}`;
};

export const validarCuadratura = (lineas: { debe: number; haber: number }[]): { totalDebe: number; totalHaber: number; diferencia: number; cuadrado: boolean } => {
  if (lineas.length < 2) throw ValidationError('Un comprobante contable debe contener al menos dos renglones.');
  let sumaDebeCentavos = 0;
  let sumaHaberCentavos = 0;
  for (const l of lineas) {
    if (l.debe < 0 || l.haber < 0) throw ValidationError('Los importes del comprobante no pueden ser negativos.');
    if (l.debe > 0 && l.haber > 0) throw ValidationError('Una linea contable no puede registrar simultaneamente Debe y Haber.');
    if (l.debe === 0 && l.haber === 0) throw ValidationError('Una linea contable no puede tener importe cero.');
    sumaDebeCentavos += Math.round(l.debe * 100);
    sumaHaberCentavos += Math.round(l.haber * 100);
  }
  const totalDebe = sumaDebeCentavos / 100;
  const totalHaber = sumaHaberCentavos / 100;
  const diferencia = Math.abs(sumaDebeCentavos - sumaHaberCentavos) / 100;
  const cuadrado = diferencia === 0 && totalDebe > 0;
  return { totalDebe, totalHaber, diferencia, cuadrado };
};

export const planificarAsientoVenta = (params: {
  nroFactura: string;
  totalBruto: number;
  iva: number;
  it: number;
  totalNeto: number;
  costoVentas: number;
}): PlanAsientoResultado => {
  const lineas: LineaAsientoPlan[] = [
    { codigoCuenta: CODIGOS_CUENTA.CAJA, debe: redondear2(params.totalBruto), haber: 0, glosaLinea: 'Ingreso efectivo por venta' },
    { codigoCuenta: CODIGOS_CUENTA.IT_GASTO, debe: redondear2(params.it), haber: 0, glosaLinea: 'Gasto IT 3%' },
    { codigoCuenta: CODIGOS_CUENTA.VENTAS_MEDICAMENTOS, debe: 0, haber: redondear2(params.totalNeto), glosaLinea: 'Ingreso neto 87%' },
    { codigoCuenta: CODIGOS_CUENTA.DEBITO_FISCAL_IVA, debe: 0, haber: redondear2(params.iva), glosaLinea: 'Débito Fiscal IVA 13%' },
    { codigoCuenta: CODIGOS_CUENTA.IT_POR_PAGAR, debe: 0, haber: redondear2(params.it), glosaLinea: 'Pasivo fiscal IT 3%' },
  ];
  if (params.costoVentas > 0) {
    const costo = redondear2(params.costoVentas);
    lineas.push({ codigoCuenta: CODIGOS_CUENTA.COSTO_VENTAS, debe: costo, haber: 0, glosaLinea: 'Costo mercadería despachada FEFO' });
    lineas.push({ codigoCuenta: CODIGOS_CUENTA.INVENTARIO, debe: 0, haber: costo, glosaLinea: 'Descargo almacén por venta' });
  }
  const cuadre = validarCuadratura(lineas);
  if (!cuadre.cuadrado) throw ValidationError(`Descuadre contable en venta: Debe ${cuadre.totalDebe} != Haber ${cuadre.totalHaber}`);
  return {
    tipo: 'INGRESO',
    glosa: `Venta de medicamentos s/ Factura N° ${params.nroFactura}`,
    totalDebe: cuadre.totalDebe,
    totalHaber: cuadre.totalHaber,
    lineas,
  };
};

export const planificarAsientoVentaAnulada = (params: {
  nroFactura: string;
  totalBruto: number;
  iva: number;
  it: number;
  totalNeto: number;
  costoVentas: number;
}): PlanAsientoResultado => {
  const lineas: LineaAsientoPlan[] = [
    { codigoCuenta: CODIGOS_CUENTA.VENTAS_MEDICAMENTOS, debe: redondear2(params.totalNeto), haber: 0, glosaLinea: 'Reversión ingreso 87%' },
    { codigoCuenta: CODIGOS_CUENTA.DEBITO_FISCAL_IVA, debe: redondear2(params.iva), haber: 0, glosaLinea: 'Reversión Débito Fiscal IVA 13%' },
    { codigoCuenta: CODIGOS_CUENTA.IT_POR_PAGAR, debe: redondear2(params.it), haber: 0, glosaLinea: 'Reversión pasivo fiscal IT 3%' },
    { codigoCuenta: CODIGOS_CUENTA.CAJA, debe: 0, haber: redondear2(params.totalBruto), glosaLinea: 'Reembolso efectivo a cliente' },
    { codigoCuenta: CODIGOS_CUENTA.IT_GASTO, debe: 0, haber: redondear2(params.it), glosaLinea: 'Reversión gasto IT 3%' },
  ];
  if (params.costoVentas > 0) {
    const costo = redondear2(params.costoVentas);
    lineas.push({ codigoCuenta: CODIGOS_CUENTA.INVENTARIO, debe: costo, haber: 0, glosaLinea: 'Reingreso a almacén de lote' });
    lineas.push({ codigoCuenta: CODIGOS_CUENTA.COSTO_VENTAS, debe: 0, haber: costo, glosaLinea: 'Reversión costo de ventas' });
  }
  const cuadre = validarCuadratura(lineas);
  if (!cuadre.cuadrado) throw ValidationError(`Descuadre contable en anulación: Debe ${cuadre.totalDebe} != Haber ${cuadre.totalHaber}`);
  return {
    tipo: 'EGRESO',
    glosa: `Anulación de venta y reversión contable s/ Factura N° ${params.nroFactura}`,
    totalDebe: cuadre.totalDebe,
    totalHaber: cuadre.totalHaber,
    lineas,
  };
};

export const planificarAsientoCompra = (params: { numeroOrden: string; total: number }): PlanAsientoResultado => {
  const total = redondear2(params.total);
  const iva = redondear2(total * 0.13);
  const inventario = redondear2(total - iva);
  const lineas: LineaAsientoPlan[] = [
    { codigoCuenta: CODIGOS_CUENTA.INVENTARIO, debe: inventario, haber: 0, glosaLinea: 'Ingreso existencias (87%)' },
    { codigoCuenta: CODIGOS_CUENTA.CREDITO_FISCAL_IVA, debe: iva, haber: 0, glosaLinea: 'Crédito Fiscal IVA (13%)' },
    { codigoCuenta: CODIGOS_CUENTA.PROVEEDORES, debe: 0, haber: total, glosaLinea: 'Obligación comercial proveedor (100%)' },
  ];
  const cuadre = validarCuadratura(lineas);
  if (!cuadre.cuadrado) throw ValidationError(`Descuadre contable en compra: Debe ${cuadre.totalDebe} != Haber ${cuadre.totalHaber}`);
  return {
    tipo: 'TRASPASO',
    glosa: `Recepción de mercadería s/ Orden de Compra N° ${params.numeroOrden}`,
    totalDebe: cuadre.totalDebe,
    totalHaber: cuadre.totalHaber,
    lineas,
  };
};

export const calcularSaldoCuenta = (tipo: string, sumaDebe: number, sumaHaber: number) => {
  const d = redondear2(sumaDebe);
  const h = redondear2(sumaHaber);
  const esDeudor = tipo === 'ACTIVO' || tipo === 'GASTO';
  const saldoDeudor = d > h ? redondear2(d - h) : 0;
  const saldoAcreedor = h > d ? redondear2(h - d) : 0;
  const saldoNeto = esDeudor ? redondear2(d - h) : redondear2(h - d);
  return { sumaDebe: d, sumaHaber: h, saldoDeudor, saldoAcreedor, saldoNeto };
};

const calcularLiquidez = (ac: number, pc: number): number => {
  if (pc > 0) return redondear2(ac / pc);
  if (ac > 0) return 999.99;
  return 0;
};

export const calcularRatiosFinancieros = (datos: {
  activoCorriente: number;
  pasivoCorriente: number;
  activoTotal: number;
  pasivoTotal: number;
  patrimonioTotal: number;
  ventasTotales: number;
  utilidadNeta: number;
}) => {
  const at = redondear2(datos.activoTotal);
  const pt = redondear2(datos.pasivoTotal);
  const pat = redondear2(datos.patrimonioTotal);
  const ventas = redondear2(datos.ventasTotales);
  const utilidad = redondear2(datos.utilidadNeta);

  return {
    liquidezCorriente: calcularLiquidez(redondear2(datos.activoCorriente), redondear2(datos.pasivoCorriente)),
    capitalDeTrabajo: redondear2(datos.activoCorriente - datos.pasivoCorriente),
    endeudamiento: at > 0 ? redondear2((pt / at) * 100) : 0,
    margenNeto: ventas > 0 ? redondear2((utilidad / ventas) * 100) : 0,
    roe: pat > 0 ? redondear2((utilidad / pat) * 100) : 0,
    roa: at > 0 ? redondear2((utilidad / at) * 100) : 0,
  };
};

export * from './contabilidad.avanzada.reglas.js';
