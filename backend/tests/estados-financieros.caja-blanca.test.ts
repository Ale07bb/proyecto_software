import { describe, expect, it } from 'vitest';
import { armarBalanceGeneral, armarEstadoResultados } from '../src/services/contabilidad.estados.js';
import type { LineaBalanceComprobacionDTO } from '../src/repositories/contabilidad.tipos.js';

interface MontosLinea {
  debe: number;
  haber: number;
}

const linea = (
  codigo: string,
  nombre: string,
  tipo: string,
  montos: MontosLinea,
): LineaBalanceComprobacionDTO => ({
  cuentaId: 1,
  codigo,
  nombre,
  tipo,
  nivel: 5,
  sumaDebe: montos.debe,
  sumaHaber: montos.haber,
  saldoDeudor: montos.debe > montos.haber ? montos.debe - montos.haber : 0,
  saldoAcreedor: montos.haber > montos.debe ? montos.haber - montos.debe : 0,
});

describe('Caja Blanca: Estados Financieros y Ley 843 (Partida Doble)', () => {
  it('Escenario A (con pérdida y saldos reguladores): valida cuadratura exacta y que Activo regulador no sea filtrado (CB-09)', () => {
    const cuentas: LineaBalanceComprobacionDTO[] = [
      linea('1.1.1.01', 'Caja Moneda Nacional', 'ACTIVO', { debe: 50000, haber: 40000 }), // saldo = +10,000
      linea('1.1.4.01', 'Inventario de Medicamentos', 'ACTIVO', { debe: 20000, haber: 25000 }), // saldo = -5,000 (acreedor temporal)
      linea('1.2.1.02', 'Depreciación Acumulada', 'ACTIVO', { debe: 0, haber: 2000 }), // saldo = -2,000 (reguladora contra-activo)
      linea('2.1.3.01', 'Débito Fiscal IVA', 'PASIVO', { debe: 0, haber: 1000 }), // saldo = +1,000
      linea('3.1.1.01', 'Capital Social', 'PATRIMONIO', { debe: 0, haber: 10000 }), // saldo = +10,000
      linea('4.1.1.01', 'Ventas de Medicamentos', 'INGRESO', { debe: 0, haber: 6000 }), // ingreso = 6,000
      linea('5.1.1.01', 'Costo de Ventas', 'GASTO', { debe: 10000, haber: 0 }), // costo = 10,000 -> perdida 4,000
      linea('5.2.1.05', 'Impuesto a las Transacciones', 'GASTO', { debe: 4000, haber: 0 }), // gasto = 4,000 -> perdida total 8,000
    ];

    const er = armarEstadoResultados(cuentas);
    expect(er.utilidadOperativa).toBe(-8000);
    expect(er.iueEstimado).toBe(0); // Sin IUE en pérdida
    expect(er.utilidadNeta).toBe(-8000);

    const bg = armarBalanceGeneral(cuentas);
    expect(bg.activoCorriente.find((c) => c.codigo === '1.1.4.01')?.saldo).toBe(-5000);
    expect(bg.activoNoCorriente.find((c) => c.codigo === '1.2.1.02')?.saldo).toBe(-2000);
    expect(bg.totalActivo).toBe(3000); // 10000 - 5000 - 2000 = 3000
    expect(bg.totalPasivo).toBe(1000);
    expect(bg.totalPatrimonio).toBe(2000); // 10000 (capital) - 8000 (resultado) = 2000
    expect(bg.totalPasivoYPatrimonio).toBe(3000); // 1000 + 2000 = 3000
    expect(bg.cuadrado).toBe(true);
    expect(bg.diferencia).toBe(0);
  });

  it('Escenario B (con utilidad positiva): calcula provisión IUE 25% y mantiene Balance cuadrado', () => {
    const cuentas: LineaBalanceComprobacionDTO[] = [
      linea('1.1.1.01', 'Caja Moneda Nacional', 'ACTIVO', { debe: 80000, haber: 0 }), // saldo = 80,000
      linea('1.1.4.01', 'Inventario de Medicamentos', 'ACTIVO', { debe: 40000, haber: 10000 }), // saldo = 30,000
      linea('2.1.1.01', 'Cuentas por Pagar Proveedores', 'PASIVO', { debe: 0, haber: 20000 }), // saldo = 20,000
      linea('3.1.1.01', 'Capital Social', 'PATRIMONIO', { debe: 0, haber: 50000 }), // saldo = 50,000
      linea('4.1.1.01', 'Ventas de Medicamentos', 'INGRESO', { debe: 0, haber: 100000 }), // ingreso = 100,000
      linea('5.1.1.01', 'Costo de Ventas', 'GASTO', { debe: 40000, haber: 0 }), // costo = 40,000
      linea('5.2.1.01', 'Sueldos y Salarios', 'GASTO', { debe: 20000, haber: 0 }), // gasto = 20,000 -> utilidad = 40,000
    ];

    const er = armarEstadoResultados(cuentas);
    expect(er.utilidadOperativa).toBe(40000);
    expect(er.iueEstimado).toBe(10000); // 25% de 40,000
    expect(er.utilidadNeta).toBe(30000);

    const bg = armarBalanceGeneral(cuentas);
    expect(bg.totalActivo).toBe(110000); // 80,000 + 30,000 = 110,000
    expect(bg.totalPasivo).toBe(20000);
    expect(bg.resultadoEjercicio).toBe(40000);
    expect(bg.totalPatrimonio).toBe(90000); // 50,000 (capital) + 40,000 (resultado) = 90,000
    expect(bg.totalPasivoYPatrimonio).toBe(110000); // 20,000 + 90,000 = 110,000
    expect(bg.cuadrado).toBe(true);
    expect(bg.diferencia).toBe(0);
  });
});
