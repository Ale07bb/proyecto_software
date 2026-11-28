import { bolivianos } from '@/utils/formato';
import type { BalanceGeneral, EstadoResultados } from '@/api/contabilidad';

export function descargarBlob(contenido: string, nombreArchivo: string, tipoMime: string) {
  const blob = new Blob([contenido], { type: tipoMime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

interface CuentaSimple {
  codigo: string;
  nombre: string;
  saldo: number;
}

const mapearCuentasCsv = (cuentas?: CuentaSimple[]): string[] => {
  if (!cuentas || cuentas.length === 0) return [];
  return cuentas.map((c) => `"${c.codigo}","${c.nombre}","${bolivianos(c.saldo)}"`);
};

function filasActivoCsv(bg: BalanceGeneral): string[] {
  const lineas: string[] = [`"","ACTIVO",""`];
  const corr = mapearCuentasCsv(bg.activoCorriente);
  if (corr.length > 0) {
    lineas.push(`"","Activo Corriente",""`, ...corr, `"","Total Activo Corriente","${bolivianos(bg.totalActivoCorriente ?? 0)}"`);
  }
  const noCorr = mapearCuentasCsv(bg.activoNoCorriente);
  if (noCorr.length > 0) {
    lineas.push(`"","Activo No Corriente",""`, ...noCorr, `"","Total Activo No Corriente","${bolivianos(bg.totalActivoNoCorriente ?? 0)}"`);
  }
  const legacy = mapearCuentasCsv(bg.activo?.cuentas);
  if (legacy.length > 0) lineas.push(...legacy);

  lineas.push(`"","TOTAL ACTIVO","${bolivianos(bg.totalActivo)}"`);
  return lineas;
}

function filasPasivoCsv(bg: BalanceGeneral): string[] {
  const lineas: string[] = [``, `"","PASIVO",""`];
  const corr = mapearCuentasCsv(bg.pasivoCorriente);
  if (corr.length > 0) {
    lineas.push(`"","Pasivo Corriente",""`, ...corr, `"","Total Pasivo Corriente","${bolivianos(bg.totalPasivoCorriente ?? 0)}"`);
  }
  const noCorr = mapearCuentasCsv(bg.pasivoNoCorriente);
  if (noCorr.length > 0) {
    lineas.push(`"","Pasivo No Corriente",""`, ...noCorr, `"","Total Pasivo No Corriente","${bolivianos(bg.totalPasivoNoCorriente ?? 0)}"`);
  }
  const legacy = mapearCuentasCsv(bg.pasivo?.cuentas);
  if (legacy.length > 0) lineas.push(...legacy);

  const totPasivo = bg.totalPasivo ?? (bg.pasivo?.total ?? 0);
  lineas.push(`"","TOTAL PASIVO","${bolivianos(totPasivo)}"`);
  return lineas;
}

function filasPatrimonioCsv(bg: BalanceGeneral): string[] {
  const patrCuentas = Array.isArray(bg.patrimonio) ? bg.patrimonio : (bg.patrimonio?.cuentas ?? []);
  const cuentas = mapearCuentasCsv(patrCuentas);
  const base = (bg.patrimonio as { total?: number })?.total ?? 0;
  const totPatr = bg.totalPatrimonio ?? (base + bg.resultadoEjercicio);
  const cuadreStr = bg.cuadrado ? 'SÍ (Diferencia: 0.00 Bs.)' : `NO (Diferencia: ${bolivianos(bg.diferencia)} Bs.)`;

  return [
    ``,
    `"","PATRIMONIO",""`,
    ...cuentas,
    `"","Resultado del Ejercicio","${bolivianos(bg.resultadoEjercicio)}"`,
    `"","TOTAL PATRIMONIO","${bolivianos(totPatr)}"`,
    `"","TOTAL PASIVO Y PATRIMONIO","${bolivianos(bg.totalPasivoYPatrimonio)}"`,
    `"","Cuadrado","${cuadreStr}"`,
  ];
}

export function generarCsvEstadosFinancieros(bg: BalanceGeneral, er: EstadoResultados, anio: number): string {
  const cabecera = [
    `"FARMACORP S.A. - ESTADOS FINANCIEROS (LEY 843 / NC 11)"`,
    `"Gestión: ${anio} · Expresado en Bolivianos (Bs.) · Fecha de Emisión: ${new Date().toISOString().slice(0, 10)}"`,
    ``,
    `"=== BALANCE GENERAL ==="`,
    `"Código","Cuenta","Saldo (Bs.)"`,
  ];
  const iue = er.provisionIUE ?? er.iueEstimado ?? 0;
  const erLines = [
    ``,
    `"=== ESTADO DE RESULTADOS ==="`,
    `"Concepto","","Monto (Bs.)"`,
    `"Ingresos por Ventas Netas","","${bolivianos(er.ingresosOperativos)}"`,
    `"(-) Costo de Mercadería Vendida","","(${bolivianos(er.costoVentas)})"`,
    `"(=) Utilidad Bruta","","${bolivianos(er.utilidadBruta)}"`,
    `"(-) Gastos Operativos","","(${bolivianos(er.gastosOperativos)})"`,
    `"(=) Utilidad Operativa","","${bolivianos(er.utilidadOperativa)}"`,
    `"(-) Provisión IUE (Ley 843, 25 %)","","(${bolivianos(iue)})"`,
    `"(=) Utilidad Neta del Ejercicio","","${bolivianos(er.utilidadNeta)}"`,
    ``,
    `"FARMACORP S.A. · Expresado en Bolivianos · Ley 843 / NC 11 · Gestión activa"`,
  ];
  return '\uFEFF' + [...cabecera, ...filasActivoCsv(bg), ...filasPasivoCsv(bg), ...filasPatrimonioCsv(bg), ...erLines].join('\n');
}

const sanitizarAscii = (str: string): string =>
  str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[—–]/g, '-')
    .replace(/[“”"]/g, '"')
    .replace(/[·•]/g, '-')
    .replace(/°/g, 'o')
    .replace(/[^\x20-\x7E]/g, ' ');

const escaparTextoPdf = (str: string): string =>
  str.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

const armarPdfStream = (lineas: string[]): string => {
  const comandos = lineas.map((l) => `(${escaparTextoPdf(sanitizarAscii(l))}) '`);
  return ['BT', '/F1 9 Tf', '13 TL', '45 745 Td', ...comandos, 'ET'].join('\n');
};

const lineasBalanceGeneralPdf = (bg: BalanceGeneral): string[] => {
  const totPasivo = bg.totalPasivo ?? (bg.pasivo?.total ?? 0);
  const basePatr = (bg.patrimonio as { total?: number })?.total ?? 0;
  const totPatr = bg.totalPatrimonio ?? (basePatr + (bg.resultadoEjercicio ?? 0));
  const cuadreStr = bg.cuadrado ? 'CUADRADO (Diferencia: 0.00 Bs.)' : `DESCUADRADO (${bolivianos(bg.diferencia)} Bs.)`;
  return [
    '1. BALANCE GENERAL',
    '-'.repeat(72),
    `Total Activo:                  ${bolivianos(bg.totalActivo).padStart(15)} Bs.`,
    `Total Pasivo:                  ${bolivianos(totPasivo).padStart(15)} Bs.`,
    `Total Patrimonio:              ${bolivianos(totPatr).padStart(15)} Bs.`,
    `Total Pasivo y Patrimonio:     ${bolivianos(bg.totalPasivoYPatrimonio).padStart(15)} Bs.`,
    `Estado de Cuadratura:          ${cuadreStr}`,
  ];
};

const lineasEstadoResultadosPdf = (er: EstadoResultados): string[] => {
  const iue = er.provisionIUE ?? er.iueEstimado ?? 0;
  return [
    '2. ESTADO DE RESULTADOS',
    '-'.repeat(72),
    `Ingresos por Ventas Netas:     ${bolivianos(er.ingresosOperativos).padStart(15)} Bs.`,
    `(-) Costo de Mercaderia:       ${bolivianos(er.costoVentas).padStart(15)} Bs.`,
    `(=) Utilidad Bruta:            ${bolivianos(er.utilidadBruta).padStart(15)} Bs.`,
    `(-) Gastos Operativos:         ${bolivianos(er.gastosOperativos).padStart(15)} Bs.`,
    `(=) Utilidad Operativa:        ${bolivianos(er.utilidadOperativa).padStart(15)} Bs.`,
    `(-) Provision IUE (Ley 843):   ${bolivianos(iue).padStart(15)} Bs.`,
    `(=) Utilidad Neta Ejercicio:   ${bolivianos(er.utilidadNeta).padStart(15)} Bs.`,
  ];
};

const armarLineasReportePdf = (bg: BalanceGeneral, er: EstadoResultados, anio: number): string[] => {
  const sep = '='.repeat(72);
  const fecha = new Date().toISOString().slice(0, 10);
  return [
    sep,
    'SIGFAR - FARMACIAS CORPORATIVAS "FARMACORP"',
    `ESTADOS FINANCIEROS OFICIALES - LEY 843 / NC 11 (GESTION ${anio})`,
    `Fecha de emision: ${fecha}`,
    sep,
    '',
    ...lineasBalanceGeneralPdf(bg),
    '',
    ...lineasEstadoResultadosPdf(er),
    sep,
    'FARMACORP S.A. - Expresado en Bolivianos - Ley 843 / NC 11 - Gestion activa',
  ];
};

const byteLen = (s: string): number => new TextEncoder().encode(s).length;

export function generarPdfEstadosFinancieros(bg: BalanceGeneral, er: EstadoResultados, anio: number): string {
  const lineas = armarLineasReportePdf(bg, er, anio);
  const streamContent = armarPdfStream(lineas);
  const streamLen = byteLen(streamContent);

  const obj1 = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  const obj2 = '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n';
  const obj3 = '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n';
  const obj4 = '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n';
  const obj5 = `5 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamContent}\nendstream\nendobj\n`;

  const header = '%PDF-1.4\n';
  const off1 = byteLen(header);
  const off2 = off1 + byteLen(obj1);
  const off3 = off2 + byteLen(obj2);
  const off4 = off3 + byteLen(obj3);
  const off5 = off4 + byteLen(obj4);
  const startXref = off5 + byteLen(obj5);

  const pad = (n: number) => String(n).padStart(10, '0');
  const xref = `xref\n0 6\n0000000000 65535 f \n${pad(off1)} 00000 n \n${pad(off2)} 00000 n \n${pad(off3)} 00000 n \n${pad(off4)} 00000 n \n${pad(off5)} 00000 n \n`;
  const trailer = `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${startXref}\n%%EOF\n`;

  return header + obj1 + obj2 + obj3 + obj4 + obj5 + xref + trailer;
}

export const generarTextoPdfEstadosFinancieros = (bg: BalanceGeneral, er: EstadoResultados, anio: number): string =>
  generarPdfEstadosFinancieros(bg, er, anio);
