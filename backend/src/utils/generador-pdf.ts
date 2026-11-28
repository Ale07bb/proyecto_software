/**
 * Motor PDF único multipágina nativo estándar %PDF-1.4 (sin librerías pesadas).
 * Soporta orientación portrait/landscape automática, paginación real, repetición de
 * cabeceras, tablas documentales alineadas al centavo y tabla xref exacta al byte.
 */

export type OrientacionPdf = 'portrait' | 'landscape';

export interface OpcionesDocumentoPdf {
  orientacion?: OrientacionPdf;
  pie?: string;
  cabeceraColumnas?: string;
  separadorColumnas?: string;
}

export interface ColumnaDocumental {
  clave: string;
  cabecera: string;
  ancho?: number;
  alineacion?: 'izq' | 'der';
  esMoneda?: boolean;
}

export interface TablaDocumentalOpts {
  anchoMax?: number;
  incluirTotales?: boolean;
  etiquetaTotales?: string;
  orientacion?: OrientacionPdf;
}

export interface ResultadoTablaDocumental {
  cabecera: string;
  separador: string;
  lineas: string[];
  anchoTotal: number;
  orientacionRecomendada: OrientacionPdf;
}

export interface GeometriaPdf {
  orientacion: OrientacionPdf;
  mediaBox: string;
  tamanoFuente: number;
  interlineado: number;
  margenX: number;
  margenY: number;
  maxChars: number;
  lineasPorHoja: number;
}

interface BloquePaginaParams {
  lineasSlice: string[];
  geom: GeometriaPdf;
  titulo: string;
  fecha: string;
  numPag: number;
  totPags: number;
  opciones?: OpcionesDocumentoPdf;
}

export const sanitizarAscii = (str: string): string =>
  str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[áäàâ]/gi, 'a')
    .replace(/[éëèê]/gi, 'e')
    .replace(/[íïìî]/gi, 'i')
    .replace(/[óöòô]/gi, 'o')
    .replace(/[úüùû]/gi, 'u')
    .replace(/ñ/gi, 'n')
    .replace(/[—–]/g, '-')
    .replace(/[“”"]/g, '"')
    .replace(/[·•]/g, '-')
    .replace(/°/g, 'o')
    .replace(/[^\x20-\x7E]/g, ' ');

const escaparPdf = (str: string): string =>
  str.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

const pad10 = (n: number): string => String(n).padStart(10, '0');

export function configurarGeometria(orientacion: OrientacionPdf): GeometriaPdf {
  if (orientacion === 'landscape') {
    return {
      orientacion: 'landscape',
      mediaBox: '[0 0 792 612]',
      tamanoFuente: 7.5,
      interlineado: 11,
      margenX: 32,
      margenY: 575,
      maxChars: 152,
      lineasPorHoja: 42,
    };
  }
  return {
    orientacion: 'portrait',
    mediaBox: '[0 0 612 792]',
    tamanoFuente: 8.5,
    interlineado: 12,
    margenX: 36,
    margenY: 750,
    maxChars: 95,
    lineasPorHoja: 52,
  };
}

function formatearCelda(val: unknown, col: ColumnaDocumental, ancho: number): string {
  if (col.esMoneda || typeof val === 'number') {
    const num = Number(val);
    const str = Number.isNaN(num) ? '0.00' : num.toFixed(2);
    return str.padStart(ancho);
  }
  const str = String(val ?? '').slice(0, ancho);
  return col.alineacion === 'der' ? str.padStart(ancho) : str.padEnd(ancho);
}

function armarFilaTotales(
  columnas: ColumnaDocumental[],
  anchos: number[],
  filas: Record<string, unknown>[],
  etiqueta?: string,
): string[] {
  const celdas = columnas.map((col, i) => {
    if (col.esMoneda) {
      const sum = filas.reduce((acc, f) => acc + (Number(f[col.clave]) || 0), 0);
      return sum.toFixed(2).padStart(anchos[i]!);
    }
    if (i === 0) return (etiqueta ?? 'SUMAS IGUALES').slice(0, anchos[i]!).padEnd(anchos[i]!);
    return ''.padEnd(anchos[i]!);
  });
  const filaStr = celdas.join(' | ');
  const sepDoble = '='.repeat(filaStr.length);
  return [sepDoble, filaStr, sepDoble];
}

export function formatearTablaDocumental(
  columnas: ColumnaDocumental[],
  filas: Record<string, unknown>[],
  opts: TablaDocumentalOpts = {},
): ResultadoTablaDocumental {
  const anchos = columnas.map((c) => c.ancho ?? Math.max(c.cabecera.length, c.esMoneda ? 14 : 12));
  const anchoTotal = anchos.reduce((a, b) => a + b, 0) + (columnas.length - 1) * 3;
  const orientacionRecomendada: OrientacionPdf = opts.orientacion ?? (anchoTotal > 90 ? 'landscape' : 'portrait');

  const cabecera = columnas.map((c, i) => c.cabecera.padEnd(anchos[i]!)).join(' | ');
  const separador = '-'.repeat(cabecera.length);
  const lineasDatos = filas.map((fila) =>
    columnas.map((col, i) => formatearCelda(fila[col.clave], col, anchos[i]!)).join(' | '),
  );

  const lineasTotales = opts.incluirTotales ? armarFilaTotales(columnas, anchos, filas, opts.etiquetaTotales) : [];
  return {
    cabecera,
    separador,
    lineas: [...lineasDatos, ...lineasTotales],
    anchoTotal,
    orientacionRecomendada,
  };
}

function generarBloquePagina(params: BloquePaginaParams): string {
  const { lineasSlice, geom, titulo, fecha, numPag, totPags, opciones } = params;
  const sep = '='.repeat(Math.min(geom.maxChars, 148));
  const cabeceraBloque = [
    sep,
    'SIGFAR - FARMACIAS CORPORATIVAS "FARMACORP"',
    titulo.toUpperCase(),
    `Fecha de emision: ${fecha}`,
    sep,
    ...(opciones?.cabeceraColumnas ? [opciones.cabeceraColumnas, opciones.separadorColumnas ?? sep] : []),
  ];

  const pieTexto = `Pagina ${numPag} de ${totPags} | ${opciones?.pie ?? 'FARMACORP S.A. - Ley 843'}`;
  const totalLineasCabeceraYPie = cabeceraBloque.length + 2;
  const lineasRelleno = Math.max(0, geom.lineasPorHoja - totalLineasCabeceraYPie - lineasSlice.length);
  const relleno = Array(lineasRelleno).fill('');

  const todasLasLineas = [...cabeceraBloque, ...lineasSlice, ...relleno, sep, pieTexto];
  const comandos = todasLasLineas.map((l) => `(${escaparPdf(sanitizarAscii(l))}) '`);
  return ['BT', `/F1 ${geom.tamanoFuente} Tf`, `${geom.interlineado} TL`, `${geom.margenX} ${geom.margenY} Td`, ...comandos, 'ET'].join('\n');
}

function generarBufferFinal(cabecera: string, objetos: string[]): Buffer {
  let offset = Buffer.byteLength(cabecera, 'latin1');
  const offsets: number[] = [0];
  for (const obj of objetos) {
    offsets.push(offset);
    offset += Buffer.byteLength(obj, 'latin1');
  }

  const xrefOffset = offset;
  const numObj = objetos.length;
  let xref = `xref\n0 ${numObj + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= numObj; i++) {
    xref += `${pad10(offsets[i]!)} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${numObj + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  const fullPdf = cabecera + objetos.join('') + xref + trailer;
  return Buffer.from(fullPdf, 'latin1');
}

function ensamblarPdf(streams: string[], geom: GeometriaPdf): Buffer {
  const numPags = streams.length;
  const cabecera = '%PDF-1.4\n';

  const obj1 = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  const kidsStr = Array.from({ length: numPags }, (_, i) => `${4 + 2 * i} 0 R`).join(' ');
  const obj2 = `2 0 obj\n<< /Type /Pages /Kids [${kidsStr}] /Count ${numPags} >>\nendobj\n`;
  const obj3 = '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n';

  const objetos: string[] = [obj1, obj2, obj3];
  for (let i = 0; i < numPags; i++) {
    const pageId = 4 + 2 * i;
    const streamId = 5 + 2 * i;
    const streamStr = streams[i]!;
    const streamLen = Buffer.byteLength(streamStr, 'latin1');

    const objPage = `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox ${geom.mediaBox} /Resources << /Font << /F1 3 0 R >> >> /Contents ${streamId} 0 R >>\nendobj\n`;
    const objStream = `${streamId} 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamStr}\nendstream\nendobj\n`;
    objetos.push(objPage, objStream);
  }

  return generarBufferFinal(cabecera, objetos);
}

export function construirPdfDesdeLineas(
  titulo: string,
  lineas: string[],
  opciones?: OpcionesDocumentoPdf | string,
): Buffer {
  const opts: OpcionesDocumentoPdf = typeof opciones === 'string' ? { pie: opciones } : (opciones ?? {});
  const maxLongitud = Math.max(
    ...lineas.map((l) => l.length),
    opts.cabeceraColumnas?.length ?? 0,
    0,
  );
  const orientacion: OrientacionPdf = opts.orientacion ?? (maxLongitud > 90 ? 'landscape' : 'portrait');
  const geom = configurarGeometria(orientacion);
  const fecha = new Date().toISOString().slice(0, 10);

  const overhead = (opts.cabeceraColumnas ? 7 : 5) + 2;
  const utiles = Math.max(10, geom.lineasPorHoja - overhead);
  const totalPags = Math.max(1, Math.ceil(lineas.length / utiles));

  const streams: string[] = [];
  for (let i = 0; i < totalPags; i++) {
    const slice = lineas.slice(i * utiles, (i + 1) * utiles);
    streams.push(generarBloquePagina({
      lineasSlice: slice,
      geom,
      titulo,
      fecha,
      numPag: i + 1,
      totPags: totalPags,
      opciones: opts,
    }));
  }
  return ensamblarPdf(streams, geom);
}

export {
  generarPdfGuiaRemision,
  generarGuiaRemisionPdf,
  generarPdfFactura,
  generarPdfBalanceGeneral,
  generarPdfEstadoResultados,
  generarPdfFlujoCaja,
} from './generador-pdf-documentos.js';
