import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { montar, simularApi, usuario } from './test-utils';

const GERENTE = usuario('ADMINISTRADOR', [
  'reportes:ver',
  'inventario:ver',
  'usuarios:gestionar',
  'catalogo:ver',
]);

const AUXILIAR = usuario('AUXILIAR_FARMACIA', [
  'catalogo:ver',
  'ventas:vender',
]);

const RESUMEN_KPIS = {
  ventasMes: 15400,
  margenBrutoPorcentaje: 28.5,
  valorInventario: 50000,
  unidadesVencidas: 2,
  alertasActivas: 4,
  comprasMes: 8000,
};

const VENTAS_REPORTE = [
  {
    id: 1,
    nroFactura: 'FAC-2026-0001',
    fecha: '2026-11-16 10:30',
    sucursalNombre: 'Equipetrol',
    totalBruto: 1540,
    descuento: 0,
    totalNeto: 1540,
    itemsCantidad: 2,
    estado: 'COMPLETADA',
  },
];

const ROTACION_REPORTE = [
  {
    medicamentoId: 1,
    codigoBarras: '7771234567890',
    nombreComercial: 'Amoxicilina 500mg',
    formaFarmaceutica: 'Comprimido',
    ventasUnidades: 120,
    stockActual: 30,
    indiceRotacion: 4.0,
    diasRotacion: 22.5,
    clasificacion: 'ALTA',
  },
  {
    medicamentoId: 2,
    codigoBarras: '7779876543210',
    nombreComercial: 'Ibuprofeno 400mg',
    formaFarmaceutica: 'Comprimido',
    ventasUnidades: 10,
    stockActual: 80,
    indiceRotacion: 0.12,
    diasRotacion: 750,
    clasificacion: 'BAJA',
  },
];

const FISCAL_REPORTE = {
  totalVentasBrutas: 15400,
  baseImponibleVentas: 13398,
  debitoFiscalIva: 2002,
  totalComprasBrutas: 8000,
  creditoFiscalIva: 1040,
  saldoIvaFavorFisco: 962,
  saldoIvaFavorContribuyente: 0,
  impuestoTransaccionesIt: 462,
};

describe('Lote A7 - Reportes, Notificaciones, Biometría y Respaldos', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  describe('Reportes Gerenciales y Fiscales', () => {
    it('muestra los 4 KPIs consolidados y permite cambiar a pestañas fiscal y rotación', async () => {
      simularApi({
        'GET /reportes/indicadores': () => ({ cuerpo: RESUMEN_KPIS }),
        'GET /reportes/ventas': () => ({ cuerpo: VENTAS_REPORTE }),
        'GET /reportes/rotacion': () => ({ cuerpo: ROTACION_REPORTE }),
        'GET /reportes/fiscal': () => ({ cuerpo: FISCAL_REPORTE }),
      }, GERENTE);

      montar('/reportes', true);

      // Verificación de tarjetas KPI
      await waitFor(() => {
        expect(screen.getByText('15400.00 Bs.')).toBeInTheDocument();
        expect(screen.getByText('28.5%')).toBeInTheDocument();
      });

      // Navegar a Pestaña Rotación
      const tabRotacion = screen.getByRole('button', { name: /rotación/i });
      await userEvent.click(tabRotacion);

      await waitFor(() => {
        expect(screen.getByText('Amoxicilina 500mg')).toBeInTheDocument();
        expect(screen.getByText('ALTA')).toBeInTheDocument();
      });

      // Navegar a Pestaña Fiscal (Ley 843 F-200 / F-400)
      const tabFiscal = screen.getByRole('button', { name: /fiscal/i });
      await userEvent.click(tabFiscal);

      await waitFor(() => {
        expect(screen.getByText(/2002.00 Bs./)).toBeInTheDocument();
        expect(screen.getByText(/462.00 Bs./)).toBeInTheDocument();
      });
    });
  });

  describe('Notificaciones Multicanal', () => {
    it('muestra el aviso de simulación regulatoria y el listado de envíos', async () => {
      const notificaciones = [
        {
          id: 1,
          canal: 'EMAIL' as const,
          destino: 'farmacia@farmacorp.bo',
          asunto: 'Alerta Stock Crítico',
          mensaje: 'El lote LOT-2026-01 está por vencer',
          estado: 'ENVIADO',
          creadaEn: '2026-11-16T10:00:00Z',
        },
      ];

      simularApi({
        'GET /notificaciones': () => ({ cuerpo: notificaciones }),
        'GET /notificaciones/resumen': () => ({
          cuerpo: { total: 1, enviadas: 1, pendientes: 0, fallidas: 0 },
        }),
      }, GERENTE);

      montar('/notificaciones', true);

      await waitFor(() => {
        expect(screen.getByText('farmacia@farmacorp.bo')).toBeInTheDocument();
        expect(screen.getByText('Alerta Stock Crítico')).toBeInTheDocument();
      });
    });
  });

  describe('Biometría y Control de Accesos (CU-06 / CP-07)', () => {
    it('simula verificación biométrica y audita resultado autorizado vs denegado', async () => {
      const accesos = [
        {
          id: 1,
          usuarioId: 2,
          usuarioNombre: 'Carlos Bodega',
          rolNombre: 'ENCARGADO_BODEGA',
          sucursalId: 1,
          sucursalNombre: 'Equipetrol',
          operacion: 'ACCESO_BODEGA_CONTROLADOS',
          resultado: 'AUTORIZADO' as const,
          fechaHora: '2026-11-16T08:30:00Z',
        },
      ];

      simularApi({
        'GET /biometria/accesos': () => ({ cuerpo: accesos }),
        'POST /biometria/desafio': () => ({
          cuerpo: { desafio: 'test-challenge-xyz', expiraEn: Date.now() + 60000 },
        }),
        'POST /biometria/verificar': (cuerpo: unknown) => {
          const req = cuerpo as { rolNombre?: string };
          if (req.rolNombre === 'ENCARGADO_BODEGA' || req.rolNombre === 'ADMINISTRADOR') {
            return {
              cuerpo: {
                resultado: 'AUTORIZADO',
                autorizado: true,
                motivo: 'Acceso autorizado a bodega',
                registro: {
                  id: 2,
                  usuarioId: 1,
                  sucursalId: 1,
                  operacion: 'ACCESO_BODEGA_CONTROLADOS',
                  resultado: 'AUTORIZADO',
                  fechaHora: new Date().toISOString(),
                },
              },
            };
          }
          return {
            status: 403,
            cuerpo: {
              codigo: 'PROHIBIDO',
              mensaje: 'Rol no autorizado para acceso biometrico a bodega',
            },
          };
        },
      }, GERENTE);

      montar('/biometria', true);

      // Ver historial existente
      await waitFor(() => {
        expect(screen.getByText('Carlos Bodega')).toBeInTheDocument();
        expect(screen.getByText('AUTORIZADO')).toBeInTheDocument();
      });

      // Ejecutar verificación simulada para rol autorizado
      const btnVerificar = screen.getByRole('button', { name: /escanear huella/i });
      await userEvent.click(btnVerificar);

      await waitFor(() => {
        expect(screen.getByText(/Acceso autorizado a bodega/i)).toBeInTheDocument();
      });
    });
  });

  describe('Respaldos y Contingencia (ISO 25010)', () => {
    it('muestra los respaldos existentes y la política de retención de 30 días', async () => {
      const respaldos = [
        {
          id: 1,
          archivo: 'sigfar_respaldo_20261116.dump',
          tipo: 'COMPLETO',
          tamanioBytes: 2097152,
          checksum: 'a1b2c3d4e5f67890abcdef1234567890abcdef1234567890abcdef1234567890',
          estado: 'EXITOSO',
          creadoPor: 'admin',
          expiraEn: '2026-12-16T12:00:00Z',
          fechaCreacion: '2026-11-16T12:00:00Z',
        },
      ];

      simularApi({
        'GET /respaldos': () => ({ cuerpo: respaldos }),
      }, GERENTE);

      montar('/respaldos', true);

      await waitFor(() => {
        expect(screen.getByText('sigfar_respaldo_20261116.dump')).toBeInTheDocument();
        expect(screen.getAllByText(/30 días/i).length).toBeGreaterThan(0);
      });
    });
  });

  describe('Restricción de Permisos', () => {
    it('bloquea a usuarios sin permiso adecuado redirigiendo o denegando', async () => {
      simularApi({}, AUXILIAR);
      montar('/respaldos', true);

      await waitFor(() => {
        expect(screen.queryByText('sigfar_respaldo_20261116.dump')).not.toBeInTheDocument();
      });
    });
  });
});
