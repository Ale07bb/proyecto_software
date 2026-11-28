import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { montar, simularApi, usuario } from './test-utils';

const CONTADOR = usuario('CONTADOR', ['contabilidad:ver', 'contabilidad:gestionar', 'bitacora:ver']);
const CAJERO = usuario('AUXILIAR_FARMACIA', ['catalogo:ver', 'ventas:ver', 'ventas:vender']);

const GESTION = { id: 1, anio: 2026, fechaInicio: '2026-01-01', fechaFin: '2026-12-31', estado: 'ABIERTA', cerradaEn: null };
const CUENTAS = [
  { codigo: '1', nombre: 'ACTIVO', tipo: 'ACTIVO', nivel: 1, codigoPadre: null, imputable: false, estado: 'ACTIVA' },
  { codigo: '1.1.1.01.001', nombre: 'Caja Moneda Nacional', tipo: 'ACTIVO', nivel: 5, codigoPadre: '1.1.1.01', imputable: true, estado: 'ACTIVA' },
  { codigo: '4.1.1.01.001', nombre: 'Ventas de Medicamentos', tipo: 'INGRESO', nivel: 5, codigoPadre: '4.1.1.01', imputable: true, estado: 'ACTIVA' },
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
  motivoAnulacion: null,
  detalles: [
    { cuentaCodigo: '1.1.1.01.001', concepto: 'Ingreso a caja', debe: 100, haber: 0 },
    { cuentaCodigo: '4.1.1.01.001', concepto: 'Venta', debe: 0, haber: 100 },
  ],
};

const BALANCE_GENERAL = {
  gestionId: 1,
  activo: { titulo: 'ACTIVO', cuentas: [{ codigo: '1.1.1.01.001', nombre: 'Caja', saldo: 100 }], total: 100 },
  pasivo: { titulo: 'PASIVO', cuentas: [], total: 0 },
  patrimonio: { titulo: 'PATRIMONIO', cuentas: [], total: 0 },
  totalActivo: 100,
  totalPasivoYPatrimonio: 100,
  diferencia: 0,
  cuadrado: true,
  resultadoEjercicio: 100,
};

const ESTADO_RESULTADOS = {
  gestionId: 1,
  ingresosOperativos: 100,
  costoVentas: 40,
  utilidadBruta: 60,
  gastosOperativos: 10,
  utilidadOperativa: 50,
  impuestoIT: 3,
  provisionIUE: 12.5,
  utilidadNeta: 34.5,
};

const FLUJO_CAJA = {
  gestionId: 1,
  entradasOperativas: 100,
  salidasOperativas: 40,
  flujoOperativoNeto: 60,
  saldoInicialCaja: 0,
  saldoFinalCaja: 60,
};

const INDICADORES = {
  liquidezCorriente: 2.5,
  capitalDeTrabajo: 15000,
  margenNeto: 0.345,
  endeudamientoTotal: 0.25,
  roe: 0.18,
  roa: 0.12,
};

const RUTAS_BASE = {
  'GET /contabilidad/gestiones': () => ({ cuerpo: [GESTION] }),
  'GET /contabilidad/cuentas': () => ({ cuerpo: CUENTAS }),
  'GET /contabilidad/comprobantes': () => ({ cuerpo: [COMPROBANTE] }),
  'GET /contabilidad/balance-general': () => ({ cuerpo: BALANCE_GENERAL }),
  'GET /contabilidad/estado-resultados': () => ({ cuerpo: ESTADO_RESULTADOS }),
  'GET /contabilidad/flujo-caja': () => ({ cuerpo: FLUJO_CAJA }),
  'GET /contabilidad/libro-diario': () => ({ cuerpo: { gestionId: 1, totalDebe: 100, totalHaber: 100, asientos: [COMPROBANTE] } }),
  'GET /contabilidad/indicadores': () => ({ cuerpo: INDICADORES }),
  'GET /contabilidad/ejecucion-presupuestaria': () => ({ cuerpo: [{ cuentaCodigo: '1.1.1.01.001', cuentaNombre: 'Caja', presupuestado: 1000, ejecutado: 800, desvio: 200, porcentajeEjecucion: 0.8 }] }),
};

describe('Pantallas del lote A6 - Contabilidad y Finanzas', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('el menu muestra Contabilidad solo al contador y no al auxiliar de mostrador', async () => {
    simularApi(RUTAS_BASE, CONTADOR);
    const { unmount } = montar('/', true);
    expect(await screen.findByRole('link', { name: 'Contabilidad' })).toBeInTheDocument();
    unmount();

    simularApi(RUTAS_BASE, CAJERO);
    montar('/', true);
    await waitFor(() => {
      expect(screen.queryByRole('link', { name: 'Contabilidad' })).not.toBeInTheDocument();
    });
  });

  it('el plan de cuentas lista las cuentas y distingue cuentas imputables de titulos', async () => {
    simularApi(RUTAS_BASE, CONTADOR);
    montar('/contabilidad', true);
    expect(await screen.findByText('1.1.1.01.001')).toBeInTheDocument();
    expect(screen.getByText('Caja Moneda Nacional')).toBeInTheDocument();
    expect(screen.getByText('Título')).toBeInTheDocument();
    expect(screen.getAllByText('Sí').length).toBe(2);
  });

  it('el formulario de comprobante verifica en vivo la cuadratura del asiento', async () => {
    const crear = vi.fn((_c: unknown) => ({ status: 201, cuerpo: COMPROBANTE }));
    simularApi({ ...RUTAS_BASE, 'POST /contabilidad/comprobantes': crear }, CONTADOR);
    montar('/contabilidad', true);

    await userEvent.click(await screen.findByRole('button', { name: 'Comprobantes' }));
    await userEvent.click(screen.getByRole('button', { name: '+ Nuevo comprobante' }));

    const inputsDebe = screen.getAllByPlaceholderText('Debe');
    const inputsHaber = screen.getAllByPlaceholderText('Haber');
    const inputGlosa = screen.getByPlaceholderText('Pago de servicios...');

    await userEvent.type(inputGlosa, 'Asiento de prueba');
    await userEvent.type(inputsDebe[0]!, '100');
    await userEvent.type(inputsHaber[1]!, '80');

    expect(screen.getByText(/Descuadrado/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();

    await userEvent.clear(inputsHaber[1]!);
    await userEvent.type(inputsHaber[1]!, '100');

    expect(screen.getByText('Cuadrado')).toBeInTheDocument();
    const btnGuardar = screen.getByRole('button', { name: 'Guardar' });
    expect(btnGuardar).not.toBeDisabled();

    await userEvent.click(btnGuardar);
    await waitFor(() => expect(crear).toHaveBeenCalled());
  });

  it('los estados financieros muestran el balance general cuadrado y el estado de resultados', async () => {
    simularApi(RUTAS_BASE, CONTADOR);
    montar('/contabilidad', true);

    await userEvent.click(await screen.findByRole('button', { name: 'Estados Financieros' }));
    expect(await screen.findByText(/Balance General Cuadrado/)).toBeInTheDocument();
    expect(screen.getByText('Diferencia: 0.00 Bs.')).toBeInTheDocument();
    expect(screen.getAllByText('100.00 Bs.').length).toBeGreaterThan(0);

    const selector = screen.getByLabelText('Seleccionar estado');
    await userEvent.selectOptions(selector, 'ESTADO_RESULTADOS');

    expect(await screen.findByText(/Provisión IUE \(Ley 843, 25 %\)/)).toBeInTheDocument();
    expect(screen.getByText(/Utilidad Neta del Ejercicio/)).toBeInTheDocument();
  });

  it('los indicadores financieros muestran las tarjetas ejecutivas con sus formulas', async () => {
    simularApi(RUTAS_BASE, CONTADOR);
    montar('/contabilidad', true);

    await userEvent.click(await screen.findByRole('button', { name: 'Indicadores' }));
    expect(await screen.findByText('Liquidez Corriente')).toBeInTheDocument();
    expect(screen.getByText('2.50x')).toBeInTheDocument();
    expect(screen.getByText('15000.00 Bs.')).toBeInTheDocument();
    expect(screen.getByText('Activo Corriente ÷ Pasivo Corriente')).toBeInTheDocument();
  });
});
