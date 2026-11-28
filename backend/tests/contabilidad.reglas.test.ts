import { describe, expect, it } from 'vitest';
import {
  calcularDuPontYCCC,
  calcularPuntoEquilibrioMultiproducto,
  calcularRatiosFinancieros,
  calcularSaldoCuenta,
  generarActaNotarial,
  generarNumeroComprobante,
  planificarAsientoBajaVencimiento,
  planificarAsientoCompra,
  planificarAsientoDepreciacion,
  planificarAsientoVenta,
  planificarAsientoVentaAnulada,
  simularLiquidacionTributaria,
  validarCuadratura,
  CODIGOS_CUENTA,
} from '../src/services/contabilidad.reglas.js';

describe('Reglas de contabilidad y partida doble (Ley 843)', () => {
  describe('Validación de cuadratura (Debe = Haber)', () => {
    it('acepta lineas perfectamente cuadradas con importes positivos', () => {
      const res = validarCuadratura([
        { debe: 100, haber: 0 },
        { debe: 0, haber: 100 },
      ]);
      expect(res.cuadrado).toBe(true);
      expect(res.diferencia).toBe(0);
      expect(res.totalDebe).toBe(100);
      expect(res.totalHaber).toBe(100);
    });

    it('rechaza si tiene menos de dos lineas', () => {
      expect(() => validarCuadratura([{ debe: 100, haber: 0 }])).toThrow('al menos dos renglones');
    });

    it('rechaza si un importe es negativo', () => {
      expect(() => validarCuadratura([{ debe: -10, haber: 0 }, { debe: 0, haber: 10 }])).toThrow('no pueden ser negativos');
    });

    it('rechaza si una linea tiene tanto Debe como Haber simultaneos', () => {
      expect(() => validarCuadratura([{ debe: 10, haber: 10 }, { debe: 0, haber: 20 }])).toThrow('simultaneamente');
    });

    it('rechaza si una linea tiene importe cero en ambos lados', () => {
      expect(() => validarCuadratura([{ debe: 0, haber: 0 }, { debe: 10, haber: 0 }, { debe: 0, haber: 10 }])).toThrow('importe cero');
    });

    it('detecta descuadre cuando Debe != Haber', () => {
      const res = validarCuadratura([
        { debe: 100, haber: 0 },
        { debe: 0, haber: 90 },
      ]);
      expect(res.cuadrado).toBe(false);
      expect(res.diferencia).toBe(10);
    });
  });

  describe('Asiento automático de Venta (Ley 843)', () => {
    it('genera asiento de venta cuadrado: Caja 100%, IT 3%, Ventas 87%, Débito Fiscal 13%, IT por Pagar 3%', () => {
      const plan = planificarAsientoVenta({
        nroFactura: 'F-2026-000001',
        totalBruto: 100,
        iva: 13,
        it: 3,
        totalNeto: 87,
        costoVentas: 60,
      });

      expect(plan.tipo).toBe('INGRESO');
      expect(plan.totalDebe).toBe(163); // 100 (caja) + 3 (it gasto) + 60 (costo)
      expect(plan.totalHaber).toBe(163); // 87 (ventas) + 13 (debito) + 3 (it pasivo) + 60 (inventario)

      const caja = plan.lineas.find((l) => l.codigoCuenta === CODIGOS_CUENTA.CAJA);
      const ventas = plan.lineas.find((l) => l.codigoCuenta === CODIGOS_CUENTA.VENTAS_MEDICAMENTOS);
      const debito = plan.lineas.find((l) => l.codigoCuenta === CODIGOS_CUENTA.DEBITO_FISCAL_IVA);
      const costo = plan.lineas.find((l) => l.codigoCuenta === CODIGOS_CUENTA.COSTO_VENTAS);
      const inventario = plan.lineas.find((l) => l.codigoCuenta === CODIGOS_CUENTA.INVENTARIO);

      expect(caja?.debe).toBe(100);
      expect(ventas?.haber).toBe(87);
      expect(debito?.haber).toBe(13);
      expect(costo?.debe).toBe(60);
      expect(inventario?.haber).toBe(60);
    });

    it('redondea exactamente al centavo con importes fraccionarios sin descuadre', () => {
      const plan = planificarAsientoVenta({
        nroFactura: 'F-2026-000002',
        totalBruto: 33.33,
        iva: 4.33,
        it: 1.0,
        totalNeto: 29.0,
        costoVentas: 15.5,
      });
      expect(plan.totalDebe).toBe(plan.totalHaber);
    });
  });

  describe('Asiento inverso de Venta Anulada', () => {
    it('revierte exactamente el asiento de venta con sumas iguales', () => {
      const plan = planificarAsientoVentaAnulada({
        nroFactura: 'F-2026-000001',
        totalBruto: 100,
        iva: 13,
        it: 3,
        totalNeto: 87,
        costoVentas: 60,
      });

      expect(plan.tipo).toBe('EGRESO');
      expect(plan.totalDebe).toBe(163);
      expect(plan.totalHaber).toBe(163);

      const caja = plan.lineas.find((l) => l.codigoCuenta === CODIGOS_CUENTA.CAJA);
      const ventas = plan.lineas.find((l) => l.codigoCuenta === CODIGOS_CUENTA.VENTAS_MEDICAMENTOS);
      expect(caja?.haber).toBe(100); // devolucion de caja
      expect(ventas?.debe).toBe(87); // devolucion de venta
    });
  });

  describe('Asiento automático de Compra (Ley 843)', () => {
    it('genera asiento de compra: Inventario 87%, Crédito Fiscal IVA 13%, Proveedor 100%', () => {
      const plan = planificarAsientoCompra({
        numeroOrden: 'OC-2026-000001',
        total: 1000,
      });

      expect(plan.tipo).toBe('TRASPASO');
      expect(plan.totalDebe).toBe(1000);
      expect(plan.totalHaber).toBe(1000);

      const inv = plan.lineas.find((l) => l.codigoCuenta === CODIGOS_CUENTA.INVENTARIO);
      const cf = plan.lineas.find((l) => l.codigoCuenta === CODIGOS_CUENTA.CREDITO_FISCAL_IVA);
      const prov = plan.lineas.find((l) => l.codigoCuenta === CODIGOS_CUENTA.PROVEEDORES);

      expect(inv?.debe).toBe(870);
      expect(cf?.debe).toBe(130);
      expect(prov?.haber).toBe(1000);
    });
  });

  describe('Saldos por naturaleza de cuenta', () => {
    it('cuenta de ACTIVO calcula saldo deudor = Debe - Haber', () => {
      const s = calcularSaldoCuenta('ACTIVO', 500, 200);
      expect(s.saldoDeudor).toBe(300);
      expect(s.saldoAcreedor).toBe(0);
      expect(s.saldoNeto).toBe(300);
    });

    it('cuenta de PASIVO calcula saldo acreedor = Haber - Debe', () => {
      const s = calcularSaldoCuenta('PASIVO', 100, 400);
      expect(s.saldoAcreedor).toBe(300);
      expect(s.saldoDeudor).toBe(0);
      expect(s.saldoNeto).toBe(300);
    });
  });

  describe('Ratios financieros', () => {
    it('calcula liquidez, capital de trabajo, endeudamiento y margen neto', () => {
      const ratios = calcularRatiosFinancieros({
        activoCorriente: 200_000,
        pasivoCorriente: 100_000,
        activoTotal: 500_000,
        pasivoTotal: 200_000,
        patrimonioTotal: 300_000,
        ventasTotales: 400_000,
        utilidadNeta: 60_000,
      });

      expect(ratios.liquidezCorriente).toBe(2); // 200k / 100k
      expect(ratios.capitalDeTrabajo).toBe(100_000); // 200k - 100k
      expect(ratios.endeudamiento).toBe(40); // (200k / 500k) * 100
      expect(ratios.margenNeto).toBe(15); // (60k / 400k) * 100
      expect(ratios.roe).toBe(20); // (60k / 300k) * 100
      expect(ratios.roa).toBe(12); // (60k / 500k) * 100
    });
  });

  describe('Formato de comprobantes', () => {
    it('genera numeracion oficial de comprobantes CI, CE, CT', () => {
      expect(generarNumeroComprobante('INGRESO', 1, 2026)).toBe('CI-2026-000001');
      expect(generarNumeroComprobante('EGRESO', 42, 2026)).toBe('CE-2026-000042');
      expect(generarNumeroComprobante('TRASPASO', 350, 2026)).toBe('CT-2026-000350');
    });
  });

  describe('Simulador de Liquidación Tributaria (IVA 13%, IT 3% y Compensación IUE Art. 77)', () => {
    it('liquida F-200 IVA con débito mayor a crédito y aplica saldo crédito anterior', () => {
      const res = simularLiquidacionTributaria({
        periodo: '2026-11',
        ventasBrutas: 100000,
        comprasBrutas: 60000,
        saldoCreditoAnterior: 1000,
        saldoIueDisponible: 5000,
      });

      expect(res.debitoFiscal).toBe(13000); // 100k * 13%
      expect(res.creditoFiscal).toBe(7800); // 60k * 13%
      expect(res.saldoIvaPeriodo).toBe(5200); // 13000 - 7800
      expect(res.saldoFavorFisco).toBe(5200);
      expect(res.ivaPagar).toBe(4200); // 5200 - 1000 anterior
      expect(res.saldoCreditoSiguienteMes).toBe(0);

      // IT 3% con compensación IUE
      expect(res.itBruto).toBe(3000); // 100k * 3%
      expect(res.iueCompensado).toBe(3000); // cubre 100%
      expect(res.itEfectivoPagar).toBe(0); // 0 en efectivo
      expect(res.saldoIueRemanente).toBe(2000); // 5000 - 3000
      expect(res.totalTributosEfectivoPagar).toBe(4200);
    });

    it('liquida F-200 a favor del contribuyente cuando compras superan ventas', () => {
      const res = simularLiquidacionTributaria({
        periodo: '2026-11',
        ventasBrutas: 40000,
        comprasBrutas: 80000,
        saldoCreditoAnterior: 500,
        saldoIueDisponible: 0,
      });

      expect(res.debitoFiscal).toBe(5200);
      expect(res.creditoFiscal).toBe(10400);
      expect(res.saldoIvaPeriodo).toBe(-5200);
      expect(res.saldoFavorContribuyente).toBe(5200);
      expect(res.saldoCreditoSiguienteMes).toBe(5700); // 5200 + 500
      expect(res.ivaPagar).toBe(0);
      expect(res.itBruto).toBe(1200);
      expect(res.itEfectivoPagar).toBe(1200); // no hay IUE
    });
  });

  describe('Punto de Equilibrio Multiproducto Farmacéutico', () => {
    it('calcula MCP, PE en unidades y PE en Bs respetando mezcla Wi', () => {
      const res = calcularPuntoEquilibrioMultiproducto({
        costosFijos: {
          alquiler: 12000,
          sueldos: 24000,
          servicios: 4500,
          segurosSoftware: 3500,
        },
      });

      expect(res.costosFijosDetalle.total).toBe(44000);
      expect(res.margenContribucionPonderado).toBeGreaterThan(0);
      expect(res.puntoEquilibrioUnidades).toBeGreaterThan(0);
      expect(res.puntoEquilibrioBs).toBeGreaterThan(0);
      expect(res.lineas.length).toBe(4);
      expect(res.analisisSensibilidad.ahorroUnidades).toBeGreaterThan(0);
    });
  });

  describe('Descomposición DuPont y Ciclo de Conversión de Efectivo (CCC)', () => {
    it('calcula 3 factores DuPont (ROE = Margen Neto x Rotacion x Apalancamiento) y CCC (DIO + DSO - DPO)', () => {
      const res = calcularDuPontYCCC({
        activoTotal: 1000000,
        patrimonioTotal: 600000,
        ventasTotales: 1500000,
        costoVentas: 900000,
        utilidadNeta: 180000,
        inventarioPromedio: 150000,
        cuentasPorCobrar: 100000,
        cuentasPorPagar: 120000,
        comprasTotales: 950000,
      });

      // Margen neto = 180k / 1.5M = 0.12 (12%)
      expect(res.dupont.margenNeto).toBe(0.12);
      // Rotación = 1.5M / 1M = 1.5
      expect(res.dupont.rotacionActivos).toBe(1.5);
      // Apalancamiento = 1M / 600k = 1.67
      expect(res.dupont.multiplicadorApalancamiento).toBe(1.67);
      expect(res.dupont.roe).toBeCloseTo(0.3006, 2);
      expect(res.dupont.roa).toBeCloseTo(0.18, 2);

      // CCC = DIO + DSO - DPO
      expect(res.ccc.dioDias).toBeGreaterThan(0);
      expect(res.ccc.dsoDias).toBeGreaterThan(0);
      expect(res.ccc.dpoDias).toBeGreaterThan(0);
      expect(res.ccc.cccDias).toBeCloseTo(res.ccc.dioDias + res.ccc.dsoDias - res.ccc.dpoDias, 1);
      expect(['OPTIMO', 'ADECUADO', 'CRITICO']).toContain(res.ccc.estadoDiagnostico);
    });

    it('calcula DuPont correctamente ante pérdida neta (utilidad negativa)', () => {
      const res = calcularDuPontYCCC({
        activoTotal: 500000,
        patrimonioTotal: 250000,
        ventasTotales: 300000,
        costoVentas: 250000,
        utilidadNeta: -30000,
        inventarioPromedio: 50000,
        cuentasPorCobrar: 20000,
        cuentasPorPagar: 35000,
        comprasTotales: 200000,
      });

      expect(res.dupont.margenNeto).toBe(-0.1);
      expect(res.dupont.roe).toBeLessThan(0);
      expect(res.dupont.roa).toBeLessThan(0);
    });
  });

  describe('Bajas por Vencimiento (D.S. 24051 Art. 30) y Depreciación (Art. 22)', () => {
    it('planifica asiento de baja por vencimiento cargando a Pérdida por Mermas y acreditando Inventario', () => {
      const plan = planificarAsientoBajaVencimiento({
        lotes: [
          { cantidad: 10, costoUnitario: 25.5 },
          { cantidad: 5, costoUnitario: 40.0 },
        ],
        motivo: 'Caducidad de lote en cuarentena',
      });

      expect(plan.tipo).toBe('TRASPASO');
      expect(plan.totalDebe).toBe(455); // 255 + 200
      expect(plan.totalHaber).toBe(455);

      const perdida = plan.lineas.find((l) => l.codigoCuenta === CODIGOS_CUENTA.PERDIDA_MERMAS);
      const inv = plan.lineas.find((l) => l.codigoCuenta === CODIGOS_CUENTA.INVENTARIO);

      expect(perdida?.debe).toBe(455);
      expect(inv?.haber).toBe(455);
    });

    it('planifica depreciacion mensual en linea recta (25% anual / 12 meses)', () => {
      const plan = planificarAsientoDepreciacion({
        valorActivo: 120000,
        periodo: '2026-11',
      });

      // 120,000 * 0.25 / 12 = 2500
      expect(plan.tipo).toBe('TRASPASO');
      expect(plan.totalDebe).toBe(2500);
      expect(plan.totalHaber).toBe(2500);

      const gasto = plan.lineas.find((l) => l.codigoCuenta === CODIGOS_CUENTA.DEPRECIACION_GASTO);
      const acum = plan.lineas.find((l) => l.codigoCuenta === CODIGOS_CUENTA.DEPRECIACION_ACUMULADA);

      expect(gasto?.debe).toBe(2500);
      expect(acum?.haber).toBe(2500);
    });

    it('emite Acta Notarial de Destrucción con firma HMAC-SHA256 para deducibilidad del IUE', () => {
      const acta = generarActaNotarial({
        sucursalId: 1,
        sucursalNombre: 'Sucursal Central Santa Cruz',
        notarioNombre: 'Dra. María René Torrico',
        notarioNumero: '74',
        motivoBaja: 'Inutilización legal por vencimiento farmacéutico',
        lotes: [
          {
            medicamentoId: 1,
            codigoMedicamento: 'MED-001',
            nombreMedicamento: 'Paracetamol 500mg',
            nroLote: 'L-2024-08',
            fechaVencimiento: '2026-10-15',
            cantidad: 20,
            costoUnitario: 5.5,
          },
        ],
        asientoId: 88,
        nroComprobante: 'CT-2026-000088',
      });

      expect(acta.nroActa).toContain('ACTA-DEST-2026');
      expect(acta.costoTotalPerdidaBs).toBe(110);
      expect(acta.notarioNumero).toBe('74');
      expect(acta.hashIntegridadHmac).toHaveLength(64); // SHA-256 hex string
    });
  });
});
