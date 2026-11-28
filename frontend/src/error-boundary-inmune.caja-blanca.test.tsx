import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { bolivianos, porcentaje } from './utils/formato';
import { normalizarLibroDiario } from './api/contabilidad.normalizadores';
import { EstadosFinancierosTab } from './pages/contabilidad/EstadosFinancierosTab';
import { IdiomaProvider } from './i18n/IdiomaProvider';
import { simularApi } from './test-utils';
import type { ComprobanteContable } from './api/contabilidad';

describe('Caja Blanca: Inmunidad ErrorBoundary y Normalización Defensiva (CB-10 / CB-11)', () => {
  it('bolivianos() y porcentaje() devuelven "—" ante undefined, null o NaN sin lanzar TypeError', () => {
    expect(bolivianos(undefined)).toBe('—');
    expect(bolivianos(null)).toBe('—');
    expect(bolivianos(NaN)).toBe('—');
    expect(bolivianos(1234.5)).toBe('1234.50');

    expect(porcentaje(undefined)).toBe('—');
    expect(porcentaje(null)).toBe('—');
    expect(porcentaje(NaN)).toBe('—');
    expect(porcentaje(0.5)).toBe('50.0 %');
  });

  it('normalizarLibroDiario() soporta polimórficamente tanto arreglo plano como objeto envuelto', () => {
    const comprobanteMock: ComprobanteContable = {
      id: 10,
      nroComprobante: 'CT-2026-000001',
      tipo: 'TRASPASO',
      gestionId: 1,
      sucursalId: 1,
      fecha: '2026-01-02T08:00:00.000Z',
      glosa: 'Apertura',
      totalDebe: 81172.28,
      totalHaber: 81172.28,
      estado: 'VIGENTE',
      origenTipo: 'APERTURA',
      origenId: null,
      motivoAnulacion: null,
      detalles: [],
    };

    // Caso 1: Arreglo plano (contrato del backend real)
    const resArray = normalizarLibroDiario([comprobanteMock]);
    expect(resArray.asientos).toHaveLength(1);
    expect(resArray.asientos[0]?.nroComprobante).toBe('CT-2026-000001');

    // Caso 2: Objeto envuelto (mock de tests unitarios)
    const resObjeto = normalizarLibroDiario({
      gestionId: 1,
      asientos: [comprobanteMock],
      totalDebe: 81172.28,
      totalHaber: 81172.28,
    });
    expect(resObjeto.asientos).toHaveLength(1);
    expect(resObjeto.asientos[0]?.totalDebe).toBe(81172.28);
  });

  it('EstadosFinancierosTab renderiza el contrato real y muestra "Diferencia: 0.00 Bs." con cuadratura', async () => {
    simularApi({
      'GET /contabilidad/balance-general': () => ({
        cuerpo: {
          activoCorriente: [{ codigo: '1.1.1.01', nombre: 'Caja', saldo: 50000 }],
          activoNoCorriente: [],
          totalActivoCorriente: 50000,
          totalActivoNoCorriente: 0,
          totalActivo: 50000,
          pasivoCorriente: [],
          pasivoNoCorriente: [],
          totalPasivoCorriente: 0,
          totalPasivoNoCorriente: 0,
          totalPasivo: 0,
          patrimonio: [{ codigo: '3.1.1.01', nombre: 'Capital Social', saldo: 50000 }],
          resultadoEjercicio: 0,
          totalPatrimonio: 50000,
          totalPasivoYPatrimonio: 50000,
          cuadrado: true,
          diferencia: 0,
        },
      }),
      'GET /contabilidad/estado-resultados': () => ({
        cuerpo: {
          ingresosOperativos: 0,
          costoVentas: 0,
          utilidadBruta: 0,
          gastosOperativos: 0,
          utilidadOperativa: 0,
          iueEstimado: 0,
          utilidadNeta: 0,
        },
      }),
      'GET /contabilidad/flujo-caja': () => ({
        cuerpo: {
          entradasEfectivo: 50000,
          salidasEfectivo: 0,
          flujoNeto: 50000,
          saldoEfectivo: 50000,
        },
      }),
    });

    render(
      <IdiomaProvider>
        <EstadosFinancierosTab gestionId={1} />
      </IdiomaProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Balance General Cuadrado/i)).toBeInTheDocument();
      expect(screen.getByText(/Diferencia\s*:\s*0\.00\s*Bs\./i)).toBeInTheDocument();
      expect(screen.getByText(/Total ACTIVO/i)).toBeInTheDocument();
    });
  });
});
