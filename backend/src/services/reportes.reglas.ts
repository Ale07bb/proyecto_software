/**
 * Reglas puras y deterministas para reportes consolidados, rotacion e impuestos (RF-19, RNF-10).
 * Sin dependencias de Express ni de base de datos.
 */

export interface MetricasRotacion {
  indiceRotacion: number;
  diasRotacion: number;
  clasificacion: 'ALTA' | 'MEDIA' | 'BAJA';
}

export interface ResumenFiscalPeriodo {
  totalVentasBrutas: number;
  baseImponibleVentas: number;
  debitoFiscalIva: number;
  totalComprasBrutas: number;
  creditoFiscalIva: number;
  saldoIvaFavorFisco: number;
  saldoIvaFavorContribuyente: number;
  impuestoTransaccionesIt: number;
}

export interface KpisConsolidados {
  ventasMes: number;
  margenBrutoPorcentaje: number;
  valorInventario: number;
  unidadesVencidas: number;
  alertasActivas: number;
  comprasMes: number;
}

/**
 * Calcula el indice de rotacion de inventario y los dias de permanencia promedio.
 * Rotacion = Ventas en unidades / Stock promedio.
 * Dias = 360 / Indice de rotacion.
 */
export const calcularRotacionInventario = (ventasUnidades: number, stockPromedio: number): MetricasRotacion => {
  if (stockPromedio <= 0) {
    return { indiceRotacion: ventasUnidades > 0 ? 99 : 0, diasRotacion: 0, clasificacion: ventasUnidades > 0 ? 'ALTA' : 'BAJA' };
  }
  const rotacion = Number((ventasUnidades / stockPromedio).toFixed(2));
  const dias = rotacion > 0 ? Math.round(360 / rotacion) : 360;

  let clasificacion: 'ALTA' | 'MEDIA' | 'BAJA' = 'MEDIA';
  if (rotacion >= 4) clasificacion = 'ALTA';
  else if (rotacion < 1.5) clasificacion = 'BAJA';

  return { indiceRotacion: rotacion, diasRotacion: dias, clasificacion };
};

/**
 * Genera el resumen fiscal mensual Ley 843 (IVA 13%, IT 3%) para los formularios F-200 y F-400.
 */
export const calcularResumenFiscal = (
  ventas: { totalBruto: number; debitoIva?: number; it?: number }[],
  compras: { total: number; creditoIva?: number }[],
): ResumenFiscalPeriodo => {
  const ventasBrutas = Number(ventas.reduce((acc, v) => acc + v.totalBruto, 0).toFixed(2));
  const debitoIva = Number(ventas.reduce((acc, v) => acc + (v.debitoIva ?? v.totalBruto * 0.13), 0).toFixed(2));
  const it = Number(ventas.reduce((acc, v) => acc + (v.it ?? v.totalBruto * 0.03), 0).toFixed(2));

  const comprasBrutas = Number(compras.reduce((acc, c) => acc + c.total, 0).toFixed(2));
  const creditoIva = Number(compras.reduce((acc, c) => acc + (c.creditoIva ?? c.total * 0.13), 0).toFixed(2));

  const diferenciaIva = Number((debitoIva - creditoIva).toFixed(2));
  const saldoFisco = diferenciaIva > 0 ? diferenciaIva : 0;
  const saldoContribuyente = diferenciaIva < 0 ? Math.abs(diferenciaIva) : 0;

  return {
    totalVentasBrutas: ventasBrutas,
    baseImponibleVentas: Number((ventasBrutas * 0.87).toFixed(2)),
    debitoFiscalIva: debitoIva,
    totalComprasBrutas: comprasBrutas,
    creditoFiscalIva: creditoIva,
    saldoIvaFavorFisco: saldoFisco,
    saldoIvaFavorContribuyente: saldoContribuyente,
    impuestoTransaccionesIt: it,
  };
};

/**
 * Consolida los KPIs operativos y financieros de la cadena de farmacias.
 */
export const calcularKpisGenerales = (
  ventas: { total: number; costo: number }[],
  inventario: { stockActual: number; costoTotal: number; vencidos: number },
  totalCompras: number,
  alertasActivas: number,
): KpisConsolidados => {
  const totalVentas = Number(ventas.reduce((acc, v) => acc + v.total, 0).toFixed(2));
  const totalCostoVentas = Number(ventas.reduce((acc, v) => acc + v.costo, 0).toFixed(2));
  const margen = totalVentas > 0 ? Number((((totalVentas - totalCostoVentas) / totalVentas) * 100).toFixed(2)) : 0;

  return {
    ventasMes: totalVentas,
    margenBrutoPorcentaje: margen,
    valorInventario: Number(inventario.costoTotal.toFixed(2)),
    unidadesVencidas: inventario.vencidos,
    alertasActivas,
    comprasMes: Number(totalCompras.toFixed(2)),
  };
};
