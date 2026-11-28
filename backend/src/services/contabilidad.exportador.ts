import {
  construirPdfDesdeLineas,
  formatearTablaDocumental,
  sanitizarAscii,
  type ColumnaDocumental,
} from '../utils/generador-pdf.js';

export type FormatoExportacion = 'json' | 'pdf' | 'xlsx';

export interface ContenidoExportado {
  tipoMime: string;
  nombreArchivo: string;
  contenido: string | Buffer;
}

export interface ExportadorLibro<T> {
  exportar(titulo: string, datos: T): ContenidoExportado;
}

const escaparCsv = (valor: string | number): string => {
  const s = String(valor ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

export const crearExportadorJson = <T>(): ExportadorLibro<T> => ({
  exportar: (titulo, datos) => ({
    tipoMime: 'application/json',
    nombreArchivo: `${sanitizarAscii(titulo).toLowerCase().replace(/[^a-z0-9]+/g, '_')}.json`,
    contenido: JSON.stringify(datos, null, 2),
  }),
});

export const crearExportadorXlsx = <T extends object[]>(columnas: ColumnaDocumental[]): ExportadorLibro<T> => ({
  exportar: (titulo, datos) => {
    const cabecera = columnas.map((c) => escaparCsv(c.cabecera)).join(',');
    const filas = datos.map((fila) => {
      const rec = fila as Record<string, unknown>;
      return columnas
        .map((c) => {
          const val = rec[c.clave];
          if (c.esMoneda || typeof val === 'number') {
            const num = Number(val);
            return Number.isNaN(num) ? '0.00' : num.toFixed(2);
          }
          return escaparCsv(val as string | number);
        })
        .join(',');
    });

    const filaTotales = columnas
      .map((c, i) => {
        if (c.esMoneda) {
          const sum = datos.reduce((acc, d) => acc + (Number((d as Record<string, unknown>)[c.clave]) || 0), 0);
          return sum.toFixed(2);
        }
        return i === 0 ? 'SUMAS IGUALES' : '';
      })
      .join(',');

    const contenido = `\uFEFF${titulo}\n\n${cabecera}\n${filas.join('\n')}\n${filaTotales}\n`;
    return {
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=utf-8',
      nombreArchivo: `${sanitizarAscii(titulo).toLowerCase().replace(/[^a-z0-9]+/g, '_')}.csv`,
      contenido,
    };
  },
});

export const crearExportadorPdf = <T extends object[]>(columnas: ColumnaDocumental[]): ExportadorLibro<T> => ({
  exportar: (titulo, datos) => {
    const tabla = formatearTablaDocumental(columnas, datos as Record<string, unknown>[], {
      orientacion: 'landscape',
      incluirTotales: true,
      etiquetaTotales: 'SUMAS IGUALES',
    });
    const pdfBuffer = construirPdfDesdeLineas(titulo, tabla.lineas, {
      orientacion: tabla.orientacionRecomendada,
      cabeceraColumnas: tabla.cabecera,
      separadorColumnas: tabla.separador,
      pie: 'Fin del reporte - Documento oficial de contabilidad Ley 843',
    });
    return {
      tipoMime: 'application/pdf',
      nombreArchivo: `${sanitizarAscii(titulo).toLowerCase().replace(/[^a-z0-9]+/g, '_')}.pdf`,
      contenido: pdfBuffer,
    };
  },
});

export const factoryExportador = <T extends object[]>(
  formato: FormatoExportacion,
  columnas: ColumnaDocumental[],
): ExportadorLibro<T> => {
  if (formato === 'xlsx') return crearExportadorXlsx<T>(columnas);
  if (formato === 'pdf') return crearExportadorPdf<T>(columnas);
  return crearExportadorJson<T>();
};
