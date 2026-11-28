import { describe, expect, it } from 'vitest';
import {
  generarCsvEstadosFinancieros,
  generarPdfEstadosFinancieros,
} from './pages/contabilidad/exportarEstadosFinancieros';
import type { BalanceGeneral, EstadoResultados } from './api/contabilidad';

const mockBg: BalanceGeneral = {
  gestionId: 2026,
  activoCorriente: [
    { codigo: '1.1.1.01', nombre: 'Caja Moneda Nacional', saldo: 50147.32 },
    { codigo: '1.1.4.01', nombre: 'Inventario de Medicamentos', saldo: 30437.56 },
  ],
  activoNoCorriente: [
    { codigo: '1.2.1.02', nombre: 'Depreciación Acumulada', saldo: -4999.99 },
  ],
  totalActivoCorriente: 80584.88,
  totalActivoNoCorriente: -4999.99,
  totalActivo: 75584.89,
  pasivoCorriente: [
    { codigo: '2.1.3.01', nombre: 'Débito Fiscal IVA', saldo: 6.15 },
    { codigo: '2.1.3.02', nombre: 'IT por Pagar', saldo: 1.43 },
  ],
  pasivoNoCorriente: [],
  totalPasivoCorriente: 7.58,
  totalPasivoNoCorriente: 0,
  totalPasivo: 7.58,
  patrimonio: [
    { codigo: '3.1.1.01', nombre: 'Capital Social Aportado', saldo: 81172.28 },
  ],
  resultadoEjercicio: -5594.97,
  totalPatrimonio: 75577.31,
  totalPasivoYPatrimonio: 75584.89,
  cuadrado: true,
  diferencia: 0,
};

const mockEr: EstadoResultados = {
  ingresosOperativos: 100000,
  costoVentas: 40000,
  utilidadBruta: 60000,
  gastosOperativos: 20000,
  utilidadOperativa: 40000,
  iueEstimado: 10000,
  utilidadNeta: 30000,
};

describe('Caja Blanca: Exportación de Estados Financieros (Excel CSV y PDF 1.4)', () => {
  it('Excel/CSV: incluye prefijo BOM UTF-8 (\\uFEFF), encabezados legales y montos formateados', () => {
    const csv = generarCsvEstadosFinancieros(mockBg, mockEr, 2026);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('FARMACORP S.A.');
    expect(csv).toContain('ESTADOS FINANCIEROS (LEY 843 / NC 11)');
    expect(csv).toContain('"1.1.1.01","Caja Moneda Nacional","50147.32"');
    expect(csv).toContain('"3.1.1.01","Capital Social Aportado","81172.28"');
    expect(csv).toContain('Utilidad Neta del Ejercicio');
  });

  it('PDF binario: inicia con %PDF-1.4, finaliza con %%EOF y contiene encabezado legal', () => {
    const pdf = generarPdfEstadosFinancieros(mockBg, mockEr, 2026);
    expect(pdf.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(pdf).toContain('FARMACORP S.A.');
    expect(pdf).toContain('ESTADOS FINANCIEROS OFICIALES');
    expect(pdf).toContain('Total Activo:');
    expect(pdf).toContain('Total Pasivo:');
    expect(pdf).toContain('Total Patrimonio:');
    expect(pdf).toContain('CUADRADO');
  });

  it('PDF binario: offsets de tabla xref coinciden exactamente con la posición en bytes TextEncoder', () => {
    const pdf = generarPdfEstadosFinancieros(mockBg, mockEr, 2026);
    const encoder = new TextEncoder();
    const bytes = encoder.encode(pdf);

    const xrefMatch = pdf.match(/xref\n0 6\n([\s\S]+?)trailer/);
    expect(xrefMatch).not.toBeNull();
    const lineas = xrefMatch ? xrefMatch[1]?.trim().split('\n') ?? [] : [];
    expect(lineas).toHaveLength(6);

    for (let objIndex = 1; objIndex <= 5; objIndex++) {
      const lineaXref = lineas[objIndex] ?? '';
      const offset = parseInt(lineaXref.slice(0, 10), 10);
      const objHeader = `${objIndex} 0 obj`;
      const objHeaderBytes = encoder.encode(objHeader);
      const sliceBytes = bytes.slice(offset, offset + objHeaderBytes.length);
      const decoded = new TextDecoder().decode(sliceBytes);
      expect(decoded).toBe(objHeader);
    }
  });
});
