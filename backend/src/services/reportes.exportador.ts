import type { ContenidoExportado, FormatoExportacion } from './contabilidad.exportador.js';
import {
  construirPdfDesdeLineas,
  formatearTablaDocumental,
  sanitizarAscii,
  type ColumnaDocumental,
} from '../utils/generador-pdf.js';

const escaparCsv = (valor: unknown): string => {
  const s = String(valor ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

export interface ColumnaReporte<T> {
  clave: keyof T | string;
  cabecera: string;
  ancho?: number;
  esMoneda?: boolean;
  alineacion?: 'izq' | 'der';
}

function generarCsvFilas<T>(datos: T[], columnas: ColumnaReporte<T>[]): string {
  const filas = datos.map((d) =>
    columnas
      .map((c) => {
        const val = (d as Record<string, unknown>)[c.clave as string];
        if (c.esMoneda || typeof val === 'number') {
          const num = Number(val);
          return Number.isNaN(num) ? '0.00' : num.toFixed(2);
        }
        return escaparCsv(val);
      })
      .join(','),
  );

  const filaTotales = columnas
    .map((c, i) => {
      if (c.esMoneda) {
        const sum = datos.reduce((acc, d) => acc + (Number((d as Record<string, unknown>)[c.clave as string]) || 0), 0);
        return sum.toFixed(2);
      }
      return i === 0 ? 'TOTALES' : '';
    })
    .join(',');

  return `${filas.join('\n')}\n${filaTotales}\n`;
}

export const exportarReporteGenerico = <T>(
  titulo: string,
  datos: T[],
  columnas: ColumnaReporte<T>[],
  formato: FormatoExportacion,
): ContenidoExportado => {
  const baseNombre = sanitizarAscii(titulo).toLowerCase().replace(/[^a-z0-9]+/g, '_');

  if (formato === 'json') {
    return {
      tipoMime: 'application/json',
      nombreArchivo: `${baseNombre}.json`,
      contenido: JSON.stringify(datos, null, 2),
    };
  }

  if (formato === 'xlsx') {
    const cabecera = columnas.map((c) => escaparCsv(c.cabecera)).join(',');
    const cuerpoCsv = generarCsvFilas(datos, columnas);
    return {
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=utf-8',
      nombreArchivo: `${baseNombre}.csv`,
      contenido: `\uFEFF${titulo}\nFecha: ${new Date().toISOString().slice(0, 10)}\n\n${cabecera}\n${cuerpoCsv}`,
    };
  }

  const colsDocumentales: ColumnaDocumental[] = columnas.map((c) => ({
    clave: String(c.clave),
    cabecera: c.cabecera,
    ancho: c.ancho,
    esMoneda: c.esMoneda,
    alineacion: c.alineacion,
  }));

  const tabla = formatearTablaDocumental(colsDocumentales, datos as Record<string, unknown>[], {
    orientacion: 'landscape',
    incluirTotales: true,
    etiquetaTotales: 'TOTALES',
  });

  const pdfBuffer = construirPdfDesdeLineas(titulo, tabla.lineas, {
    orientacion: tabla.orientacionRecomendada,
    cabeceraColumnas: tabla.cabecera,
    separadorColumnas: tabla.separador,
    pie: 'Reporte emitido por el sistema central SIGFAR - Confidencial',
  });

  return {
    tipoMime: 'application/pdf',
    nombreArchivo: `${baseNombre}.pdf`,
    contenido: pdfBuffer,
  };
};
