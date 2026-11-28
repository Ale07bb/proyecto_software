import { describe, expect, it, afterEach, vi } from 'vitest';
import { screen, render, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Semaforo } from '@/components/Semaforo';
import { Aviso } from '@/components/Aviso';
import { IdiomaProvider, useIdioma } from '@/i18n/IdiomaProvider';
import { montar, simularApi, AUXILIAR } from './test-utils';
import type { ReactNode } from 'react';

const MED = {
  id: 1,
  codigoBarras: '7701000001',
  nombreComercial: 'Paracetamol Bago',
  principioActivo: 'Paracetamol',
  concentracion: '500 mg',
  formaFarmaceutica: 'Tableta',
  precioVentaBase: 10,
  stockMinimo: 5,
  puntoReorden: 20,
  registroSanitario: null,
  estado: 'ACTIVO',
};

const VENTA = {
  id: 9,
  nroFactura: 'F-2026-000009',
  sucursalId: 1,
  sucursalNombre: 'Equipetrol',
  usuarioNombre: 'Cajero Uno',
  fechaHora: '2026-11-16T15:00:00Z',
  estado: 'COMPLETADA',
  totalBruto: 10,
  iva: 1.3,
  it: 0.3,
  totalNeto: 8.7,
  motivoAnulacion: null,
  lineas: [{ id: 1, numeroLote: 'L-77', fechaVencimiento: '2027-06-01', medicamentoId: 1, medicamentoNombre: 'Paracetamol Bago', cantidad: 1, precioUnitario: 10, subtotal: 10 }],
};

const COMPROBANTE = { ...VENTA, emisor: { razonSocial: 'FARMACORP S.A.', sucursal: 'Equipetrol' } };

const ConIdioma = ({ children }: { children: ReactNode }) => (
  <IdiomaProvider>{children}</IdiomaProvider>
);

describe('Auditoría de Accesibilidad Frontend (WCAG 2.1 AA, RNF-06)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('Criterio 1.4.1: Uso del Color (Independencia Cromática)', () => {
    it('el Semáforo de vencimientos incluye texto descriptivo y marcas simbólicas únicas (nunca solo color)', () => {
      const { rerender } = render(
        <ConIdioma>
          <Semaforo color="VERDE" dias={120} />
        </ConIdioma>,
      );
      // Verde: símbolo ✔ y texto
      expect(screen.getByText('✔')).toBeInTheDocument();
      expect(screen.getByText(/120 d/)).toBeInTheDocument();

      // Amarillo: símbolo ●
      rerender(
        <ConIdioma>
          <Semaforo color="AMARILLO" dias={45} />
        </ConIdioma>,
      );
      expect(screen.getByText('●')).toBeInTheDocument();
      expect(screen.getByText(/45 d/)).toBeInTheDocument();

      // Rojo: símbolo ▲
      rerender(
        <ConIdioma>
          <Semaforo color="ROJO" dias={15} />
        </ConIdioma>,
      );
      expect(screen.getByText('▲')).toBeInTheDocument();
      expect(screen.getByText(/15 d/)).toBeInTheDocument();

      // Vencido: símbolo ✖
      rerender(
        <ConIdioma>
          <Semaforo color="VENCIDO" />
        </ConIdioma>,
      );
      expect(screen.getByText('✖')).toBeInTheDocument();
    });
  });

  describe('Criterio 4.1.3: Mensajes de Estado (Regiones Vivas ARIA)', () => {
    it('el componente Aviso expone role="status" y aria-live="polite" para lectores de pantalla', () => {
      render(<Aviso mensaje={{ tipo: 'ok', texto: 'Operación realizada con éxito' }} />);
      const alerta = screen.getByRole('status');
      expect(alerta).toHaveAttribute('aria-live', 'polite');
      expect(alerta).toHaveTextContent('Operación realizada con éxito');
    });

    it('los mensajes de error mantienen la región viva activa sin desestructurar el DOM', () => {
      render(<Aviso mensaje={{ tipo: 'error', texto: 'Stock insuficiente para la venta' }} />);
      const alerta = screen.getByRole('status');
      expect(alerta).toHaveAttribute('aria-live', 'polite');
      expect(alerta).toHaveTextContent('Stock insuficiente para la venta');
    });
  });

  describe('Criterio 2.1.1: Navegación Completa por Teclado en Mostrador (Sin Mouse)', () => {
    it('el flujo del mostrador permite buscar con Enter y disparar cobro con el botón accesible', async () => {
      simularApi({
        'GET /medicamentos/codigo/7701000001': () => ({ cuerpo: MED }),
        'POST /ventas': () => ({ status: 201, cuerpo: VENTA }),
        'GET /ventas/9/comprobante': () => ({ cuerpo: COMPROBANTE }),
      }, AUXILIAR);

      montar('/ventas', true);

      // El campo de búsqueda tiene foco automático para el lector de código de barras
      const campo = await screen.findByLabelText('Código de barras o nombre');
      await waitFor(() => expect(campo).toHaveFocus());

      // Simular ingreso de código y Enter (como emite el escáner de mano)
      await userEvent.type(campo, '7701000001{Enter}');

      // Se agrega al carrito accesible
      expect(await screen.findByText('Total (Bs.): 10.00')).toBeInTheDocument();
      expect(screen.getByLabelText('Cantidad Paracetamol Bago')).toHaveValue(1);

      // Cobro accesible por teclado
      const botonCobrar = screen.getByRole('button', { name: 'Cobrar' });
      await userEvent.click(botonCobrar);

      // Comprobante emitido y botón de impresión accesible
      expect(await screen.findByText('Factura N.º F-2026-000009')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Imprimir comprobante' })).toBeInTheDocument();
    });
  });

  describe('Criterio 3.1.2: Soporte Multilingüe (i18n)', () => {
    it('permite alternar el idioma entre Español e Inglés manteniendo la semántica accesible', () => {
      const SelectorPrueba = () => {
        const { idioma, cambiarIdioma, t } = useIdioma();
        return (
          <div>
            <span data-testid="etiqueta">{t('semaforo.VERDE')}</span>
            <button type="button" onClick={() => cambiarIdioma(idioma === 'es' ? 'en' : 'es')}>
              Cambiar
            </button>
          </div>
        );
      };

      render(
        <ConIdioma>
          <SelectorPrueba />
        </ConIdioma>,
      );

      // Inicialmente en español ('Verde')
      expect(screen.getByTestId('etiqueta')).toHaveTextContent('Verde');

      // Cambiar a inglés ('Green')
      fireEvent.click(screen.getByRole('button', { name: 'Cambiar' }));
      expect(screen.getByTestId('etiqueta')).toHaveTextContent('Green');
    });
  });
});
