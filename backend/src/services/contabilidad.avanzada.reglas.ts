import { createHmac } from 'node:crypto';
import { ValidationError } from '../shared/errors.js';
import type {
  ActaNotarialDestruccionDTO,
  DuPontYCCCDTO,
  LoteBajaItem,
  PuntoEquilibrioDTO,
  SimulacionTributariaDTO,
} from '../repositories/contabilidad.tipos.js';
import {
  CODIGOS_CUENTA,
  redondear2,
  validarCuadratura,
  type LineaAsientoPlan,
  type PlanAsientoResultado,
} from './contabilidad.reglas.js';

export const simularLiquidacionTributaria = (params: {
  periodo: string;
  ventasBrutas: number;
  comprasBrutas: number;
  saldoCreditoAnterior?: number;
  saldoIueDisponible?: number;
}): SimulacionTributariaDTO => {
  const vb = redondear2(Math.max(0, params.ventasBrutas));
  const cb = redondear2(Math.max(0, params.comprasBrutas));
  const sca = redondear2(Math.max(0, params.saldoCreditoAnterior || 0));
  const iueDisp = redondear2(Math.max(0, params.saldoIueDisponible || 0));

  const debitoFiscal = redondear2(vb * 0.13);
  const creditoFiscal = redondear2(cb * 0.13);
  const saldoIvaPeriodo = redondear2(debitoFiscal - creditoFiscal);

  const saldoFavorFisco = saldoIvaPeriodo > 0 ? saldoIvaPeriodo : 0;
  const saldoFavorContribuyente = saldoIvaPeriodo < 0 ? redondear2(Math.abs(saldoIvaPeriodo)) : 0;
  const netoIva = redondear2(saldoFavorFisco - sca);
  const ivaPagar = netoIva > 0 ? netoIva : 0;
  let saldoCreditoSiguienteMes = 0;
  if (saldoFavorContribuyente > 0) {
    saldoCreditoSiguienteMes = redondear2(saldoFavorContribuyente + sca);
  } else if (netoIva < 0) {
    saldoCreditoSiguienteMes = redondear2(Math.abs(netoIva));
  }

  const itBruto = redondear2(vb * 0.03);
  const iueCompensado = redondear2(Math.min(itBruto, iueDisp));
  const itEfectivoPagar = redondear2(itBruto - iueCompensado);
  const saldoIueRemanente = redondear2(iueDisp - iueCompensado);

  return {
    periodo: params.periodo,
    ventasBrutas: vb,
    debitoFiscal,
    comprasBrutas: cb,
    creditoFiscal,
    saldoIvaPeriodo,
    saldoFavorFisco,
    saldoFavorContribuyente,
    saldoCreditoAnterior: sca,
    saldoCreditoSiguienteMes,
    ivaPagar,
    ingresosBrutosIT: vb,
    itBruto,
    saldoIueDisponible: iueDisp,
    iueCompensado,
    itEfectivoPagar,
    saldoIueRemanente,
    totalTributosEfectivoPagar: redondear2(ivaPagar + itEfectivoPagar),
  };
};

const LINEAS_DEFECTO_EQUILIBRIO = [
  { linea: 'Éticos (Bajo Receta)', precioVenta: 85.0, costoVariable: 65.0, pesoMezcla: 0.40 },
  { linea: 'Genéricos Esenciales', precioVenta: 30.0, costoVariable: 12.0, pesoMezcla: 0.25 },
  { linea: 'Venta Libre (OTC)', precioVenta: 45.0, costoVariable: 30.0, pesoMezcla: 0.20 },
  { linea: 'Cuidado Personal y Dermocosmética', precioVenta: 95.0, costoVariable: 55.0, pesoMezcla: 0.15 },
];

export const calcularPuntoEquilibrioMultiproducto = (params: {
  costosFijos: { alquiler: number; sueldos: number; servicios: number; segurosSoftware: number };
  lineas?: { linea: string; precioVenta: number; costoVariable: number; pesoMezcla: number }[];
}): PuntoEquilibrioDTO => {
  const items = params.lineas?.length ? params.lineas : LINEAS_DEFECTO_EQUILIBRIO;
  const sumaPesos = items.reduce((acc, l) => acc + l.pesoMezcla, 0) || 1;
  const cfTotal = redondear2(params.costosFijos.alquiler + params.costosFijos.sueldos + params.costosFijos.servicios + params.costosFijos.segurosSoftware);

  let mcpAcum = 0;
  let pPondAcum = 0;
  let cvPondAcum = 0;

  const lineasProcesadas = items.map((l) => {
    const w = redondear2(l.pesoMezcla / sumaPesos);
    const mcu = redondear2(l.precioVenta - l.costoVariable);
    const margenPct = l.precioVenta > 0 ? redondear2((mcu / l.precioVenta) * 100) : 0;
    mcpAcum += mcu * w;
    pPondAcum += l.precioVenta * w;
    cvPondAcum += l.costoVariable * w;
    return {
      linea: l.linea, precioVenta: redondear2(l.precioVenta), costoVariable: redondear2(l.costoVariable),
      margenContribucionUnitario: mcu, margenPorcentaje: margenPct, pesoMezcla: w, unidadesEquilibrio: 0, ventasEquilibrioBs: 0,
    };
  });

  const mcp = redondear2(mcpAcum) || 1;
  const precioPond = redondear2(pPondAcum);
  const peUnidades = Math.ceil(cfTotal / mcp);
  const peBs = redondear2(peUnidades * precioPond);

  for (const lp of lineasProcesadas) {
    lp.unidadesEquilibrio = Math.round(peUnidades * lp.pesoMezcla);
    lp.ventasEquilibrioBs = redondear2(lp.unidadesEquilibrio * lp.precioVenta);
  }

  const nuevoPe = Math.ceil(cfTotal / (redondear2(mcp * 1.05) || 1));
  const nuevoPeBs = redondear2(nuevoPe * precioPond);

  return {
    costosFijosDetalle: { ...params.costosFijos, total: cfTotal },
    margenContribucionPonderado: mcp,
    precioPonderado: precioPond,
    costoVariablePonderado: redondear2(cvPondAcum),
    puntoEquilibrioUnidades: peUnidades,
    puntoEquilibrioBs: peBs,
    lineas: lineasProcesadas,
    analisisSensibilidad: {
      lineaOptimizada: 'Genéricos Esenciales',
      incrementoMix: 5,
      nuevoPuntoEquilibrioUnidades: nuevoPe,
      nuevoPuntoEquilibrioBs: nuevoPeBs,
      ahorroUnidades: peUnidades - nuevoPe,
      ahorroBs: redondear2(peBs - nuevoPeBs),
    },
  };
};

export const redondear4 = (num: number): number => Math.round((num + Number.EPSILON) * 10000) / 10000;

export const calcularDuPontYCCC = (datos: {
  activoTotal: number;
  patrimonioTotal: number;
  ventasTotales: number;
  costoVentas: number;
  utilidadNeta: number;
  inventarioPromedio: number;
  cuentasPorCobrar: number;
  cuentasPorPagar: number;
  comprasTotales: number;
}): DuPontYCCCDTO => {
  const at = Math.max(1, redondear2(datos.activoTotal));
  const pat = datos.patrimonioTotal !== 0 ? redondear2(datos.patrimonioTotal) : 1;
  const ventas = Math.max(0, redondear2(datos.ventasTotales));
  const cv = Math.max(0, redondear2(datos.costoVentas));
  const compras = Math.max(1, redondear2(datos.comprasTotales || cv || 1));

  const margenNeto = ventas > 0 ? redondear4(datos.utilidadNeta / ventas) : 0;
  const rotacionActivos = redondear2(ventas / at);
  const multiplicadorApalancamiento = redondear2(at / pat);

  const dioDias = cv > 0 ? redondear2((datos.inventarioPromedio / cv) * 365) : 0;
  const dsoDias = ventas > 0 ? redondear2((datos.cuentasPorCobrar / ventas) * 365) : 0;
  const dpoDias = redondear2((datos.cuentasPorPagar / compras) * 365);
  const cccDias = redondear2(dioDias + dsoDias - dpoDias);

  let estadoDiagnostico: 'OPTIMO' | 'ADECUADO' | 'CRITICO' = 'ADECUADO';
  if (cccDias <= 35) estadoDiagnostico = 'OPTIMO';
  if (cccDias > 60) estadoDiagnostico = 'CRITICO';

  return {
    dupont: {
      margenNeto,
      rotacionActivos,
      multiplicadorApalancamiento,
      roe: redondear4(margenNeto * rotacionActivos * multiplicadorApalancamiento),
      roa: redondear4(margenNeto * rotacionActivos),
      utilidadNeta: redondear2(datos.utilidadNeta),
      ventasTotales: ventas,
      activoTotal: at,
      patrimonioTotal: pat,
    },
    ccc: {
      dioDias,
      dsoDias,
      dpoDias,
      cccDias,
      estadoDiagnostico,
      inventarioPromedio: redondear2(datos.inventarioPromedio),
      costoVentas: cv,
      cuentasPorCobrar: redondear2(datos.cuentasPorCobrar),
      cuentasPorPagar: redondear2(datos.cuentasPorPagar),
      comprasTotales: compras,
    },
  };
};

export const planificarAsientoBajaVencimiento = (params: {
  lotes: { cantidad: number; costoUnitario: number }[];
  motivo?: string;
  nroActa?: string;
}): PlanAsientoResultado => {
  let totalPerdida = 0;
  for (const l of params.lotes) totalPerdida += redondear2(l.cantidad * l.costoUnitario);
  const total = redondear2(totalPerdida);
  if (total <= 0) throw ValidationError('El importe total de la baja por vencimiento debe ser mayor a cero.');

  const lineas: LineaAsientoPlan[] = [
    { codigoCuenta: CODIGOS_CUENTA.PERDIDA_MERMAS, debe: total, haber: 0, glosaLinea: 'Baja y destrucción por caducidad (D.S. 24051 Art. 30)' },
    { codigoCuenta: CODIGOS_CUENTA.INVENTARIO, debe: 0, haber: total, glosaLinea: 'Descargo almacén fármacos vencidos' },
  ];
  return {
    tipo: 'TRASPASO',
    glosa: `Baja contable de fármacos vencidos s/ Acta Notarial ${params.nroActa || 'D.S. 24051 Art. 30'} - ${params.motivo || 'Caducidad certificada'}`,
    ...validarCuadratura(lineas),
    lineas,
  };
};

export const planificarAsientoDepreciacion = (params: {
  valorActivo: number;
  alicuotaAnual?: number;
  periodo: string;
}): PlanAsientoResultado => {
  const alicuota = params.alicuotaAnual || 0.25;
  const cuotaMensual = redondear2((params.valorActivo * alicuota) / 12);
  if (cuotaMensual <= 0) throw ValidationError('La cuota mensual de depreciación debe ser mayor a cero.');

  const lineas: LineaAsientoPlan[] = [
    { codigoCuenta: CODIGOS_CUENTA.DEPRECIACION_GASTO, debe: cuotaMensual, haber: 0, glosaLinea: `Depreciación mensual computación (${alicuota * 100}% anual)` },
    { codigoCuenta: CODIGOS_CUENTA.DEPRECIACION_ACUMULADA, debe: 0, haber: cuotaMensual, glosaLinea: 'Depreciación acumulada equipos (D.S. 24051 Art. 22)' },
  ];
  return {
    tipo: 'TRASPASO',
    glosa: `Depreciación en línea recta período ${params.periodo} según D.S. 24051 Art. 22`,
    ...validarCuadratura(lineas),
    lineas,
  };
};

export const generarActaNotarial = (params: {
  sucursalId: number;
  sucursalNombre: string;
  notarioNombre: string;
  notarioNumero: string;
  motivoBaja: string;
  lotes: { medicamentoId: number; codigoMedicamento: string; nombreMedicamento: string; nroLote: string; fechaVencimiento: string; cantidad: number; costoUnitario: number }[];
  asientoId: number;
  nroComprobante: string;
}): ActaNotarialDestruccionDTO => {
  const fechaHora = new Date().toISOString();
  const nroActa = `ACTA-DEST-${new Date().getFullYear()}-${String(params.asientoId).padStart(5, '0')}`;
  let costoTotal = 0;
  const lotesDestruidos: LoteBajaItem[] = params.lotes.map((l) => {
    const sub = redondear2(l.cantidad * l.costoUnitario);
    costoTotal += sub;
    return { ...l, costoUnitario: redondear2(l.costoUnitario), costoTotal: sub };
  });
  const totalPerdida = redondear2(costoTotal);
  const cuerpoHash = `${nroActa}|${params.sucursalId}|${params.notarioNumero}|${totalPerdida}|${fechaHora}|${params.nroComprobante}`;
  const hashIntegridadHmac = createHmac('sha256', 'sigfar-notarial-hash-secret-bolivia-2026').update(cuerpoHash).digest('hex');

  return {
    nroActa, fechaHoraEmision: fechaHora, sucursalId: params.sucursalId, sucursalNombre: params.sucursalNombre,
    notarioNombre: params.notarioNombre, notarioNumero: params.notarioNumero, motivoBaja: params.motivoBaja,
    normativaLegal: 'D.S. 24051 Art. 30 (Obsolescencia y Vencimiento en Fármacos)',
    lotesDestruidos, costoTotalPerdidaBs: totalPerdida, asientoContableId: params.asientoId, nroComprobante: params.nroComprobante, hashIntegridadHmac,
  };
};
