import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { montar, simularApi, usuario } from './test-utils';

const CONTADOR = usuario('CONTADOR', ['contabilidad:ver', 'contabilidad:gestionar', 'bitacora:ver']);

const GESTION = { id: 1, anio: 2026, fechaInicio: '2026-01-01', fechaFin: '2026-12-31', estado: 'ABIERTA', cerradaEn: null };

const CUENTAS = [
  { id: 1, codigo: '1', nombre: 'ACTIVO', tipo: 'ACTIVO', nivel: 1, codigoPadre: null, imputable: false, estado: 'ACTIVA' },
  { id: 2, codigo: '1.1.1.01.001', nombre: 'Caja Moneda Nacional', tipo: 'ACTIVO', nivel: 5, codigoPadre: '1.1.1.01', imputable: true, estado: 'ACTIVA' },
  { id: 3, codigo: '4.1.1.01.001', nombre: 'Ventas de Medicamentos', tipo: 'INGRESO', nivel: 5, codigoPadre: '4.1.1.01', imputable: true, estado: 'ACTIVA' },
];

const COMPROBANTE = {
  id: 1,
  nroComprobante: 'ING-2026-000001',
  tipo: 'INGRESO',
  gestionId: 1,
  sucursalId: 1,
  fecha: '2026-11-16T12:00:00Z',
  glosa: 'Venta del día',
  totalDebe: 100,
  totalHaber: 100,
  estado: 'VIGENTE',
  origenTipo: 'VENTA',
  origenId: 1,
  detalles: [
    { cuentaCodigo: '1.1.1.01.001', concepto: 'Ingreso a caja', debe: 100, haber: 0 },
    { cuentaCodigo: '4.1.1.01.001', concepto: 'Venta', debe: 0, haber: 100 },
  ],
};

const SIMULACION_TRIB = {
  periodo: '2026-11',
  ventasBrutas: 100000,
  debitoFiscal: 13000,
  comprasBrutas: 50000,
  creditoFiscal: 6500,
  saldoIvaPeriodo: 6500,
  saldoFavorFisco: 6500,
  saldoFavorContribuyente: 0,
  saldoCreditoAnterior: 1200,
  saldoCreditoSiguienteMes: 0,
  ivaPagar: 5300,
  ingresosBrutosIT: 100000,
  itBruto: 3000,
  saldoIueDisponible: 8500,
  iueCompensado: 3000,
  itEfectivoPagar: 0,
  saldoIueRemanente: 5500,
  totalTributosEfectivoPagar: 5300,
};

const DUPONT_CCC = {
  dupont: {
    margenNeto: 0.15,
    rotacionActivos: 1.2,
    multiplicadorApalancamiento: 1.5,
    roe: 0.27,
    roa: 0.18,
    utilidadNeta: 15000,
    ventasTotales: 100000,
    activoTotal: 83333,
    patrimonioTotal: 55555,
  },
  ccc: {
    dioDias: 45,
    dsoDias: 15,
    dpoDias: 30,
    cccDias: 30,
    estadoDiagnostico: 'OPTIMO' as const,
    inventarioPromedio: 25000,
    costoVentas: 60000,
    cuentasPorCobrar: 5000,
    cuentasPorPagar: 10000,
    comprasTotales: 40000,
  },
};

const MOVIMIENTOS_CUENTA = {
  cuenta: CUENTAS[1],
  sumaDebe: 100,
  sumaHaber: 0,
  saldoActual: 100,
  tipoSaldo: 'DEUDOR' as const,
  movimientos: [
    {
      asientoId: 1,
      nroComprobante: 'ING-2026-000001',
      fechaContable: '2026-11-16',
      glosa: 'Venta del día',
      debe: 100,
      haber: 0,
      saldoAcumulado: 100,
    },
  ],
};

const ACTA_BAJA = {
  asiento: COMPROBANTE,
  acta: {
    nroActa: 'ACTA-2026-00001',
    fechaHoraEmision: '2026-11-17T03:00:00Z',
    sucursalId: 1,
    sucursalNombre: 'Central Santa Cruz',
    notarioNombre: 'Dr. Carlos E. Morales Justiniano',
    notarioNumero: '42',
    motivoBaja: 'Caducidad de lote farmacéutico',
    normativaLegal: 'D.S. 24051 Art. 30',
    lotesDestruidos: [
      {
        medicamentoId: 1,
        codigoMedicamento: 'MED-AMX-500',
        nombreMedicamento: 'Amoxicilina 500mg',
        nroLote: 'LOT-AMX-2024-08',
        fechaVencimiento: '2026-10-15',
        cantidad: 15,
        costoUnitario: 28.5,
        costoTotal: 427.5,
      },
    ],
    costoTotalPerdidaBs: 427.5,
    asientoContableId: 1,
    nroComprobante: 'CD-2026-000005',
    hashIntegridadHmac: 'a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0',
  },
};

const DEPRECIACION_RES = {
  asientoId: 2,
  nroComprobante: 'CT-2026-000006',
  periodo: '2026-11',
  valorActivoHistorico: 48000,
  alicuotaAnual: 0.25,
  mesesVidaUtil: 48,
  cuotaMensualDepreciacion: 1000,
  cuentaGasto: '5.2.1.07',
  cuentaContraActivo: '1.2.1.02',
};

const RUTAS_AVANZADAS = {
  'GET /contabilidad/gestiones': () => ({ cuerpo: [GESTION] }),
  'GET /contabilidad/cuentas': () => ({ cuerpo: CUENTAS }),
  'GET /contabilidad/comprobantes': () => ({ cuerpo: [COMPROBANTE] }),
  'GET /contabilidad/cuentas/2/movimientos': () => ({ cuerpo: MOVIMIENTOS_CUENTA }),
  'GET /contabilidad/tributaria/simulacion': () => ({ cuerpo: SIMULACION_TRIB }),
  'GET /contabilidad/finanzas/dupont-ccc': () => ({ cuerpo: DUPONT_CCC }),
  'GET /contabilidad/finanzas/punto-equilibrio': () => ({
    cuerpo: {
      costosFijosDetalle: { alquiler: 12000, sueldos: 24000, servicios: 4500, segurosSoftware: 3500, total: 44000 },
      margenContribucionPonderado: 24.5,
      precioPonderado: 57.5,
      costoVariablePonderado: 33.0,
      puntoEquilibrioUnidades: 1796,
      puntoEquilibrioBs: 103270,
      lineas: [],
      analisisSensibilidad: {
        lineaOptimizada: 'Genéricos Esenciales',
        incrementoMix: 5,
        nuevoPuntoEquilibrioUnidades: 1711,
        nuevoPuntoEquilibrioBs: 98382.5,
        ahorroUnidades: 85,
        ahorroBs: 4887.5,
      },
    },
  }),
  'GET /contabilidad/comprobantes/1': () => ({ cuerpo: COMPROBANTE }),
  'POST /contabilidad/bajas-vencimiento': () => ({ status: 201, cuerpo: ACTA_BAJA }),
  'POST /contabilidad/depreciacion-mensual': () => ({ status: 201, cuerpo: DEPRECIACION_RES }),
};

describe('Módulos de Contabilidad y Finanzas Avanzada', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('permite abrir el modal Drill-down de Mayor al hacer clic en una cuenta imputable', async () => {
    simularApi(RUTAS_AVANZADAS, CONTADOR);
    montar('/contabilidad', true);

    expect(await screen.findByText('1.1.1.01.001')).toBeInTheDocument();
    const btnMayor = screen.getAllByTitle('Ver Mayor y Comprobantes de Origen')[0]!;
    await userEvent.click(btnMayor);

    expect(await screen.findByRole('dialog', { name: 'Drill-down Libro Mayor' })).toBeInTheDocument();
    expect(screen.getByText('DEUDOR: 100.00')).toBeInTheDocument();
    expect(screen.getByText('ING-2026-000001')).toBeInTheDocument();
  });

  it('el simulador tributario muestra F-200, F-400 y abre la pre-declaración oficial SIN', async () => {
    simularApi(RUTAS_AVANZADAS, CONTADOR);
    montar('/contabilidad', true);

    await userEvent.click(await screen.findByRole('button', { name: 'Simulador Tributario' }));
    expect(await screen.findByText('Formulario 200 — IVA (13%)')).toBeInTheDocument();
    expect(screen.getByText('Formulario 400 — IT (3%) + IUE')).toBeInTheDocument();
    expect(screen.getAllByText('5300.00').length).toBeGreaterThan(0);

    const btnPreDec = screen.getByRole('button', { name: 'Ver Pre-Declaración SIN' });
    await userEvent.click(btnPreDec);

    expect(await screen.findByRole('dialog', { name: 'Pre-Declaración Tributaria SIN' })).toBeInTheDocument();
    expect(screen.getByText(/Formulario 200 Versión 3/)).toBeInTheDocument();
    expect(screen.getByText(/Formulario 400 Versión 3/)).toBeInTheDocument();
    expect(screen.getByText(/Lic. Leidy Sanizo/)).toBeInTheDocument();
  });

  it('la calculadora de punto de equilibrio renderiza los KPIs y el grafico interactivo SVG', async () => {
    simularApi(RUTAS_AVANZADAS, CONTADOR);
    montar('/contabilidad', true);

    await userEvent.click(await screen.findByRole('button', { name: 'Punto de Equilibrio' }));
    expect(await screen.findByText('Costos Fijos Totales (CF)')).toBeInTheDocument();
    expect(screen.getByText('Margen Ponderado (MCP)')).toBeInTheDocument();
    expect(screen.getByText('Punto de Equilibrio (Q)')).toBeInTheDocument();
    expect(screen.getByText(/Curvas de Costos Totales vs Ingresos/)).toBeInTheDocument();
  });

  it('el tablero DuPont y CCC despliega el arbol de ROE y los dias de rotacion operativa', async () => {
    simularApi(RUTAS_AVANZADAS, CONTADOR);
    montar('/contabilidad', true);

    await userEvent.click(await screen.findByRole('button', { name: 'DuPont & CCC' }));
    expect(await screen.findByText('Descomposición DuPont de 3 Factores (ROE)')).toBeInTheDocument();
    expect(screen.getByText('Ciclo de Conversión de Efectivo (CCC)')).toBeInTheDocument();
    expect(screen.getAllByText(/30 Días/).length).toBeGreaterThan(0);
    expect(screen.getByText('OPTIMO')).toBeInTheDocument();
    expect(screen.getByText(/Excelente gestión de capital de trabajo/)).toBeInTheDocument();

    // Verificación de porcentajes sin inflación x100 (ROE = 27.0%, ROA = 18.0%, Margen = 15.0%)
    expect(screen.getByText('27.0 %')).toBeInTheDocument();
    expect(screen.getByText('18.0 %')).toBeInTheDocument();
    expect(screen.getByText('15.0 %')).toBeInTheDocument();
  });

  it('el tablero DuPont muestra indicador semántico rojo cuando existe pérdida neta', async () => {
    const rutasConPerdida = {
      ...RUTAS_AVANZADAS,
      'GET /contabilidad/finanzas/dupont-ccc': () => ({
        cuerpo: {
          dupont: {
            margenNeto: -0.10,
            rotacionActivos: 1.2,
            multiplicadorApalancamiento: 1.5,
            roe: -0.18,
            roa: -0.12,
            utilidadNeta: -10000,
            ventasTotales: 100000,
            activoTotal: 83333,
            patrimonioTotal: 55555,
          },
          ccc: DUPONT_CCC.ccc,
        },
      }),
    };

    simularApi(rutasConPerdida, CONTADOR);
    montar('/contabilidad', true);

    await userEvent.click(await screen.findByRole('button', { name: 'DuPont & CCC' }));
    expect(await screen.findByText('ROE (Pérdida)')).toBeInTheDocument();
    expect(screen.getByText('-18.0 %')).toBeInTheDocument();
    expect(screen.getByText('-10.0 %')).toBeInTheDocument();
  });

  it('el modulo de bajas permite agregar y eliminar lotes antes de procesar', async () => {
    simularApi(RUTAS_AVANZADAS, CONTADOR);
    montar('/contabilidad', true);

    await userEvent.click(await screen.findByRole('button', { name: 'Bajas & Depreciación' }));
    expect(await screen.findByText('2 lote(s) en lista')).toBeInTheDocument();

    // Agregar lote adicional
    await userEvent.click(screen.getByRole('button', { name: '+ Agregar Lote Vencido' }));
    expect(screen.getByText('3 lote(s) en lista')).toBeInTheDocument();

    // Eliminar un lote
    const btnsEliminar = screen.getAllByTitle('Eliminar lote');
    await userEvent.click(btnsEliminar[0]!);
    expect(screen.getByText('2 lote(s) en lista')).toBeInTheDocument();
  });

  it('el modulo de bajas y depreciacion permite procesar la baja notarial y registrar depreciacion', async () => {
    simularApi(RUTAS_AVANZADAS, CONTADOR);
    montar('/contabilidad', true);

    await userEvent.click(await screen.findByRole('button', { name: 'Bajas & Depreciación' }));
    expect(await screen.findByText(/1. Asistente de Bajas por Vencimiento/)).toBeInTheDocument();
    expect(screen.getByText(/2. Depreciación de Activos Fijos en Línea Recta/)).toBeInTheDocument();

    const btnBaja = screen.getByRole('button', { name: /Procesar Baja y Emitir Acta Notarial/ });
    await userEvent.click(btnBaja);

    expect(await screen.findByRole('dialog', { name: 'Acta Notarial de Destrucción' })).toBeInTheDocument();
    expect(screen.getByText(/ACTA-2026-00001/)).toBeInTheDocument();
    expect(screen.getByText(/a1b2c3d4e5f67890123456789abcdef/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Acta Notarial de Destrucción' })).not.toBeInTheDocument();
    });

    const btnDeprec = screen.getByRole('button', { name: /Calcular y Contabilizar Depreciación Mensual/ });
    await userEvent.click(btnDeprec);

    expect(await screen.findByText(/Comprobante de Traspaso Generado Exitosamente/)).toBeInTheDocument();
    expect(screen.getByText('CT-2026-000006')).toBeInTheDocument();
  });
});
