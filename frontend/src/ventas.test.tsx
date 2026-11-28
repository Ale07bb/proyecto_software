import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { montar, simularApi, usuario } from './test-utils';

const CAJERO = usuario('AUXILIAR_FARMACIA', ['catalogo:ver', 'inventario:ver', 'ventas:ver', 'ventas:vender']);
const JEFE = usuario('ADMIN_SUCURSAL', ['catalogo:ver', 'ventas:ver', 'ventas:vender', 'ventas:anular']);
const CONTADOR = usuario('CONTADOR', ['compras:ver', 'ventas:ver']);

const MED = { id: 1, codigoBarras: '7701000001', nombreComercial: 'Paracetamol Bago', principioActivo: 'Paracetamol', concentracion: '500 mg', formaFarmaceutica: 'Tableta', precioVentaBase: 10, stockMinimo: 5, puntoReorden: 20, registroSanitario: null, estado: 'ACTIVO' };
const OTRO = { ...MED, id: 2, codigoBarras: '7701000002', nombreComercial: 'Paracetamol Mk', precioVentaBase: 12 };
const LINEA = { id: 1, numeroLote: 'L-77', fechaVencimiento: '2027-06-01', medicamentoId: 1, medicamentoNombre: 'Paracetamol Bago', cantidad: 2, precioUnitario: 10, subtotal: 20 };
const VENTA = { id: 9, nroFactura: 'F-2026-000009', sucursalId: 1, sucursalNombre: 'Equipetrol', usuarioNombre: 'Cajero Uno', fechaHora: '2026-11-16T15:00:00Z', estado: 'COMPLETADA', totalBruto: 20, iva: 2.6, it: 0.6, totalNeto: 17.4, motivoAnulacion: null, lineas: [LINEA] };
const COMPROBANTE = { ...VENTA, emisor: { razonSocial: 'FARMACORP S.A.', sucursal: 'Equipetrol' } };

describe('Pantallas del lote A5 - ventas', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('el menu muestra Mostrador solo a quien puede vender y Ventas a quien puede consultar', async () => {
    simularApi({}, CONTADOR);
    const { unmount } = montar('/', true);
    expect(await screen.findByRole('link', { name: 'Ventas' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Mostrador' })).not.toBeInTheDocument();
    unmount();
    simularApi({}, CAJERO);
    const { unmount: unmount2 } = montar('/', true);
    expect(await screen.findByRole('link', { name: 'Mostrador' })).toBeInTheDocument();
    unmount2();
    simularApi({}, JEFE);
    montar('/', true);
    expect(await screen.findByRole('link', { name: 'Mostrador' })).toBeInTheDocument();
  });

  it('escanear el codigo agrega el producto, escanear de nuevo suma y cobrar muestra el comprobante', async () => {
    const cobrar = vi.fn((_c: unknown) => ({ status: 201, cuerpo: VENTA }));
    simularApi({ 'GET /medicamentos/codigo/7701000001': () => ({ cuerpo: MED }), 'POST /ventas': cobrar, 'GET /ventas/9/comprobante': () => ({ cuerpo: COMPROBANTE }) }, CAJERO);
    montar('/ventas', true);
    const campo = await screen.findByLabelText('Código de barras o nombre');
    await waitFor(() => expect(campo).toHaveFocus()); // el lector escribe directamente
    await userEvent.type(campo, '7701000001{Enter}');
    await userEvent.type(campo, '7701000001{Enter}');
    expect(await screen.findByText('Total (Bs.): 20.00')).toBeInTheDocument();
    expect(screen.getByLabelText('Cantidad Paracetamol Bago')).toHaveValue(2);
    await userEvent.click(screen.getByRole('button', { name: 'Cobrar' }));
    await waitFor(() => expect(cobrar).toHaveBeenCalledWith({ items: [{ medicamentoId: 1, cantidad: 2 }] }));
    expect(await screen.findByText('Factura N.º F-2026-000009')).toBeInTheDocument();
    expect(screen.getByText('FARMACORP S.A.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Imprimir comprobante' })).toBeInTheDocument();
  });

  it('solo con teclado: Ctrl+Enter cobra', async () => {
    const cobrar = vi.fn((_c: unknown) => ({ status: 201, cuerpo: VENTA }));
    simularApi({ 'GET /medicamentos/codigo/7701000001': () => ({ cuerpo: MED }), 'POST /ventas': cobrar, 'GET /ventas/9/comprobante': () => ({ cuerpo: COMPROBANTE }) }, CAJERO);
    montar('/ventas', true);
    await userEvent.type(await screen.findByLabelText('Código de barras o nombre'), '7701000001{Enter}');
    await screen.findByText('Total (Bs.): 10.00');
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    await waitFor(() => expect(cobrar).toHaveBeenCalledTimes(1));
  });

  it('un codigo desconocido busca por nombre: sin resultados avisa y varios resultados se eligen', async () => {
    simularApi({
      'GET /medicamentos/codigo/parace': () => ({ status: 404, cuerpo: { codigo: 'NO_ENCONTRADO', mensaje: 'Medicamento no encontrado' } }),
      'GET /medicamentos/codigo/zzzz': () => ({ status: 404, cuerpo: { codigo: 'NO_ENCONTRADO', mensaje: 'Medicamento no encontrado' } }),
      'GET /medicamentos': (_c) => ({ cuerpo: [MED, OTRO] }),
    }, CAJERO);
    montar('/ventas', true);
    const campo = await screen.findByLabelText('Código de barras o nombre');
    await userEvent.type(campo, 'parace{Enter}');
    expect(await screen.findByText('Varios productos coinciden: elija uno')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Agregar Paracetamol Mk/ }));
    expect(await screen.findByText('Total (Bs.): 12.00')).toBeInTheDocument();
    expect(campo).toHaveFocus();
  });

  it('si no hay stock se muestra el motivo y el carrito se conserva', async () => {
    simularApi({
      'GET /medicamentos/codigo/7701000001': () => ({ cuerpo: MED }),
      'POST /ventas': () => ({ status: 409, cuerpo: { codigo: 'STOCK_INSUFICIENTE', mensaje: 'Stock insuficiente de Paracetamol Bago: hay 0' } }),
    }, CAJERO);
    montar('/ventas', true);
    await userEvent.type(await screen.findByLabelText('Código de barras o nombre'), '7701000001{Enter}');
    await userEvent.click(await screen.findByRole('button', { name: 'Cobrar' }));
    expect(await screen.findByText(/Stock insuficiente de Paracetamol Bago/)).toBeInTheDocument();
    expect(screen.getByLabelText('Cantidad Paracetamol Bago')).toBeInTheDocument();
  });

  it('el historial: el contador ve comprobantes pero no anula', async () => {
    simularApi({ 'GET /ventas': () => ({ cuerpo: [VENTA] }), 'GET /ventas/9/comprobante': () => ({ cuerpo: COMPROBANTE }) }, CONTADOR);
    montar('/ventas/historial', true);
    await userEvent.click(await screen.findByRole('button', { name: 'Ver comprobante' }));
    expect(await screen.findByText('Factura N.º F-2026-000009', { selector: 'p' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Anular venta' })).not.toBeInTheDocument();
  });

  it('el administrador de sucursal anula con motivo y la venta anulada se marca con texto', async () => {
    const anular = vi.fn((_c: unknown) => ({ cuerpo: { ...VENTA, estado: 'ANULADA', motivoAnulacion: 'Error de digitacion' } }));
    simularApi({ 'GET /ventas': () => ({ cuerpo: [VENTA] }), 'POST /ventas/9/anular': anular }, JEFE);
    montar('/ventas/historial', true);
    await userEvent.click(await screen.findByRole('button', { name: 'Anular venta' }));
    await userEvent.type(screen.getByLabelText('Motivo de la anulación'), 'Error de digitacion');
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar anulación' }));
    await waitFor(() => expect(anular).toHaveBeenCalledWith({ motivo: 'Error de digitacion' }));
    expect(await screen.findByText('Venta anulada: el stock volvió a su lote')).toBeInTheDocument();
  });

  it('una venta anulada se ve marcada y ya no ofrece anular', async () => {
    simularApi({ 'GET /ventas': () => ({ cuerpo: [{ ...VENTA, estado: 'ANULADA', motivoAnulacion: 'x' }] }) }, JEFE);
    montar('/ventas/historial', true);
    expect(await screen.findByText(/ANULADA/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Anular venta' })).not.toBeInTheDocument();
  });
});
