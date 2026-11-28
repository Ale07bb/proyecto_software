/**
 * Constructores de documentos PDF oficiales de SIGFAR: Facturas, Guías de Remisión
 * y Estados Financieros (Balance General, Estado de Resultados, Flujo de Efectivo).
 */

import { construirPdfDesdeLineas } from './generador-pdf.js';

export function generarPdfGuiaRemision(guia: {
  numero: string;
  fechaDespacho: string | Date;
  origen: { nombre: string };
  destino: { nombre: string };
  firma: string;
  firmaValida: boolean;
  lotes: Array<{ medicamentoId: number; numeroLote: string; cantidad: number; fechaVencimiento: string }>;
}): Buffer {
  const lineas = [
    `GUIA DE REMISION OFICIAL NRO: ${guia.numero}`,
    `Fecha y hora de despacho: ${new Date(guia.fechaDespacho).toLocaleString()}`,
    `Sucursal de Origen:       ${guia.origen.nombre}`,
    `Sucursal de Destino:      ${guia.destino.nombre}`,
    '-'.repeat(72),
    'DETALLE DE MEDICAMENTOS Y LOTES ASIGNADOS (ALGORITMO FEFO):',
    '-'.repeat(72),
    'Lote       | Cantidad | Fecha Vencimiento',
    '-'.repeat(72),
    ...guia.lotes.map(
      (l) => `${l.numeroLote.padEnd(10)} | ${String(l.cantidad).padStart(8)} | ${l.fechaVencimiento}`,
    ),
    '-'.repeat(72),
    `Estado de Validacion:     ${guia.firmaValida ? 'FIRMA DIGITAL VALIDA (VERIFICADA)' : 'FIRMA INVALIDA'}`,
    `Sello Criptografico HMAC: ${guia.firma}`,
    '-'.repeat(72),
  ];
  return construirPdfDesdeLineas(`GUIA DE REMISION ${guia.numero}`, lineas, {
    orientacion: 'portrait',
    pie: 'Documento de Porte Legal - Regulacion Sanitaria AGEMED / Ley del Medicamento',
  });
}

export const generarGuiaRemisionPdf = generarPdfGuiaRemision;

export function generarPdfFactura(comprobante: {
  nroFactura: string;
  fechaHora: string | Date;
  usuarioNombre: string;
  totalBruto: number;
  iva: number;
  estado: string;
  motivoAnulacion?: string | null;
  emisor: { razonSocial: string; sucursal: string };
  lineas: Array<{ medicamentoNombre: string; numeroLote: string; cantidad: number; precioUnitario: number; subtotal: number }>;
}): Buffer {
  const cajeroLimpio = comprobante.usuarioNombre.replace(/\s*\(dev\)/gi, '').trim();
  const lineas = [
    `FACTURA DE VENTA NRO: ${comprobante.nroFactura}`,
    `Emisor:               ${comprobante.emisor.razonSocial} - ${comprobante.emisor.sucursal}`,
    `Fecha y hora:         ${new Date(comprobante.fechaHora).toLocaleString()}`,
    `Cajero responsable:   ${cajeroLimpio}`,
    `Estado de la factura: ${comprobante.estado}`,
    ...(comprobante.estado === 'ANULADA' ? [`Motivo de anulacion:  ${comprobante.motivoAnulacion ?? 'Sin motivo'}`] : []),
    '-'.repeat(72),
    'DETALLE DE PRODUCTOS DISPENSADOS:',
    '-'.repeat(72),
    'Medicamento / Lote                     | Cant. | P. Unit (Bs.) | Subtotal (Bs.)',
    '-'.repeat(72),
    ...comprobante.lineas.map(
      (l) => `${`${l.medicamentoNombre} (${l.numeroLote})`.slice(0, 38).padEnd(38)} | ${String(l.cantidad).padStart(5)} | ${l.precioUnitario.toFixed(2).padStart(13)} | ${l.subtotal.toFixed(2).padStart(14)}`,
    ),
    '-'.repeat(72),
    `TOTAL VENTA:                                            ${comprobante.totalBruto.toFixed(2).padStart(15)} Bs.`,
    `Debito Fiscal IVA (13% incluido segun Ley 843):         ${comprobante.iva.toFixed(2).padStart(15)} Bs.`,
    '-'.repeat(72),
  ];
  return construirPdfDesdeLineas(`FACTURA ${comprobante.nroFactura}`, lineas, {
    orientacion: 'portrait',
    pie: 'FARMACORP S.A. - Factura Valida para Credito Fiscal Ley 843',
  });
}

interface CuentaBalance {
  codigo: string;
  nombre: string;
  saldo: number;
}

export interface DatosBalanceGeneral {
  activoCorriente: CuentaBalance[];
  activoNoCorriente: CuentaBalance[];
  totalActivoCorriente: number;
  totalActivoNoCorriente: number;
  totalActivo: number;
  pasivoCorriente: CuentaBalance[];
  pasivoNoCorriente: CuentaBalance[];
  totalPasivoCorriente: number;
  totalPasivoNoCorriente: number;
  totalPasivo: number;
  patrimonio: CuentaBalance[];
  resultadoEjercicio: number;
  totalPatrimonio: number;
  totalPasivoYPatrimonio: number;
  cuadrado: boolean;
  diferencia: number;
}

const filaCuenta = (c: CuentaBalance) =>
  `  ${c.codigo.padEnd(12)} | ${c.nombre.slice(0, 48).padEnd(50)} | ${c.saldo.toFixed(2).padStart(14)} Bs.`;

function lineasBloqueActivo(bg: DatosBalanceGeneral): string[] {
  const sepSub = '-'.repeat(84);
  const sepDoble = '='.repeat(84);
  return [
    '1. ACTIVO',
    '1.1 ACTIVO CORRIENTE:',
    ...bg.activoCorriente.map(filaCuenta),
    sepSub,
    `TOTAL ACTIVO CORRIENTE:                                         ${bg.totalActivoCorriente.toFixed(2).padStart(14)} Bs.`,
    '',
    '1.2 ACTIVO NO CORRIENTE:',
    ...bg.activoNoCorriente.map(filaCuenta),
    sepSub,
    `TOTAL ACTIVO NO CORRIENTE:                                      ${bg.totalActivoNoCorriente.toFixed(2).padStart(14)} Bs.`,
    sepDoble,
    `TOTAL ACTIVO:                                                   ${bg.totalActivo.toFixed(2).padStart(14)} Bs.`,
    sepDoble,
  ];
}

function lineasBloquePasivoPatrimonio(bg: DatosBalanceGeneral): string[] {
  const sepSub = '-'.repeat(84);
  const sepDoble = '='.repeat(84);
  return [
    '2. PASIVO',
    '2.1 PASIVO CORRIENTE:',
    ...bg.pasivoCorriente.map(filaCuenta),
    sepSub,
    `TOTAL PASIVO CORRIENTE:                                         ${bg.totalPasivoCorriente.toFixed(2).padStart(14)} Bs.`,
    ...(bg.pasivoNoCorriente.length > 0 ? ['2.2 PASIVO NO CORRIENTE:', ...bg.pasivoNoCorriente.map(filaCuenta)] : []),
    sepDoble,
    `TOTAL PASIVO:                                                   ${bg.totalPasivo.toFixed(2).padStart(14)} Bs.`,
    sepDoble,
    '',
    '3. PATRIMONIO NETO',
    ...bg.patrimonio.map(filaCuenta),
    `  3.2.1.01     | Resultado del Ejercicio (Utilidad / Perdida)       | ${bg.resultadoEjercicio.toFixed(2).padStart(14)} Bs.`,
    sepSub,
    `TOTAL PATRIMONIO:                                               ${bg.totalPatrimonio.toFixed(2).padStart(14)} Bs.`,
    sepDoble,
    `TOTAL PASIVO Y PATRIMONIO:                                      ${bg.totalPasivoYPatrimonio.toFixed(2).padStart(14)} Bs.`,
    sepDoble,
    `ESTADO DE CUADRATURA:  ${bg.cuadrado ? 'CUADRADO (Partida Doble Verificada)' : 'DESCUADRADO'}`,
    `DIFERENCIA AL CENTAVO: ${bg.diferencia.toFixed(2).padStart(14)} Bs.`,
    sepDoble,
  ];
}

export function generarPdfBalanceGeneral(bg: DatosBalanceGeneral, gestionAnio = 2026): Buffer {
  const sepDoble = '='.repeat(84);
  const lineas = [
    `GESTION FISCAL: ${gestionAnio} · Expresado en Bolivianos (Bs) · Ley 843`,
    sepDoble,
    ...lineasBloqueActivo(bg),
    '',
    ...lineasBloquePasivoPatrimonio(bg),
  ];

  return construirPdfDesdeLineas(`BALANCE GENERAL GESTION ${gestionAnio}`, lineas, {
    orientacion: 'portrait',
    pie: 'FARMACORP S.A. - Estados Financieros Oficiales Ley 843',
  });
}

export function generarPdfEstadoResultados(er: {
  ingresosOperativos: number;
  costoVentas: number;
  utilidadBruta: number;
  gastosOperativos: number;
  utilidadOperativa: number;
  iueEstimado: number;
  utilidadNeta: number;
}, gestionAnio = 2026): Buffer {
  const sepDoble = '='.repeat(84);
  const sepSub = '-'.repeat(84);
  const fila = (etiqueta: string, monto: number) =>
    `${etiqueta.padEnd(65)} | ${monto.toFixed(2).padStart(14)} Bs.`;

  const lineas = [
    `GESTION FISCAL: ${gestionAnio} · Expresado en Bolivianos (Bs) · Ley 843`,
    sepDoble,
    fila('1. INGRESOS OPERATIVOS (VENTAS NETAS)', er.ingresosOperativos),
    fila('2. (-) COSTO DE VENTAS (MERCADERIA DISPENSADA)', er.costoVentas),
    sepSub,
    fila('(=) UTILIDAD BRUTA EN VENTAS', er.utilidadBruta),
    sepSub,
    fila('3. (-) GASTOS OPERATIVOS Y ADMINISTRATIVOS', er.gastosOperativos),
    sepSub,
    fila('(=) UTILIDAD OPERATIVA ANTES DE IMPUESTOS', er.utilidadOperativa),
    sepSub,
    fila('4. (-) PROVISION IMPUESTO SOBRE UTILIDADES (IUE 25% LEY 843)', er.iueEstimado),
    sepDoble,
    fila('(=) RESULTADO NETO DEL EJERCICIO (UTILIDAD NETA)', er.utilidadNeta),
    sepDoble,
  ];

  return construirPdfDesdeLineas(`ESTADO DE RESULTADOS GESTION ${gestionAnio}`, lineas, {
    orientacion: 'portrait',
    pie: 'FARMACORP S.A. - Estados Financieros Oficiales Ley 843',
  });
}

export function generarPdfFlujoCaja(fc: {
  entradasEfectivo: number;
  salidasEfectivo: number;
  flujoNeto: number;
  saldoEfectivo: number;
}, gestionAnio = 2026): Buffer {
  const sepDoble = '='.repeat(84);
  const sepSub = '-'.repeat(84);
  const fila = (etiqueta: string, monto: number) =>
    `${etiqueta.padEnd(65)} | ${monto.toFixed(2).padStart(14)} Bs.`;

  const lineas = [
    `GESTION FISCAL: ${gestionAnio} · Expresado en Bolivianos (Bs) · Metodo Directo`,
    sepDoble,
    fila('1. ENTRADAS DE EFECTIVO (COBRANZAS POS / CLIENTES)', fc.entradasEfectivo),
    fila('2. (-) SALIDAS DE EFECTIVO (PAGOS A PROVEEDORES / GASTOS)', fc.salidasEfectivo),
    sepSub,
    fila('(=) FLUJO NETO DE EFECTIVO DE ACTIVIDADES OPERATIVAS', fc.flujoNeto),
    sepDoble,
    fila('(=) SALDO FINAL DE EFECTIVO Y EQUIVALENTES DE EFECTIVO', fc.saldoEfectivo),
    sepDoble,
  ];

  return construirPdfDesdeLineas(`ESTADO DE FLUJO DE EFECTIVO GESTION ${gestionAnio}`, lineas, {
    orientacion: 'portrait',
    pie: 'FARMACORP S.A. - Estados Financieros Oficiales Ley 843',
  });
}
