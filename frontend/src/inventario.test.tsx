import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { montar, simularApi, usuario } from './test-utils';

const BODEGA = usuario('ENCARGADO_BODEGA', ['catalogo:ver', 'inventario:ver', 'inventario:registrar', 'transferencias:ver', 'transferencias:despachar']);
const JEFE = usuario('ADMIN_SUCURSAL', ['catalogo:ver', 'inventario:ver', 'transferencias:ver', 'transferencias:solicitar', 'transferencias:recibir']);
const AUXILIAR = usuario('AUXILIAR_FARMACIA', ['catalogo:ver', 'inventario:ver']);
const ADMIN = usuario('ADMINISTRADOR', ['catalogo:ver', 'catalogo:gestionar', 'inventario:ver', 'inventario:registrar', 'transferencias:ver', 'transferencias:aprobar']);

const MED = { id: 1, codigoBarras: '7701000001', nombreComercial: 'Paracetamol Bago', principioActivo: 'Paracetamol', concentracion: '500 mg', formaFarmaceutica: 'Tableta', precioVentaBase: 1.5, stockMinimo: 10, puntoReorden: 20, registroSanitario: null, estado: 'ACTIVO' };
const ITEM = { medicamentoId: 1, medicamentoNombre: 'Paracetamol Bago', codigoBarras: '7701000001', sucursalId: 1, sucursalNombre: 'Equipetrol', stockDisponible: 4, stockBloqueado: 9, lotes: 2, proximoVencimiento: '2026-12-01', semaforo: 'ROJO', stockMinimo: 10, puntoReorden: 20, bajoMinimo: true, enReorden: true };
const LOTE = { id: 7, medicamentoId: 1, medicamentoNombre: 'Paracetamol Bago', sucursalId: 1, sucursalNombre: 'Equipetrol', numeroLote: 'L001-A', fechaFabricacion: '2025-01-01', fechaVencimiento: '2026-12-01', stockActual: 4, costoUnitario: 1, estado: 'VIGENTE', semaforo: 'ROJO', diasParaVencer: 15 };

describe('Pantallas del lote A3', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('el catalogo muestra "Nuevo medicamento" solo a quien puede gestionarlo', async () => {
    simularApi({ 'GET /medicamentos': () => ({ cuerpo: [MED] }) }, AUXILIAR);
    montar('/catalogo', true);
    expect(await screen.findByText('Paracetamol Bago')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nuevo medicamento' })).not.toBeInTheDocument();
  });

  it('el administrador crea un medicamento y se recarga el catalogo', async () => {
    const crear = vi.fn((_c: unknown) => ({ status: 201, cuerpo: MED }));
    simularApi({ 'GET /medicamentos': () => ({ cuerpo: [] }), 'POST /medicamentos': crear }, ADMIN);
    montar('/catalogo', true);
    await userEvent.click(await screen.findByRole('button', { name: 'Nuevo medicamento' }));
    await userEvent.type(screen.getByLabelText('Código de barras'), '7701000009');
    await userEvent.type(screen.getByLabelText('Nombre comercial'), 'Ibuprofeno');
    await userEvent.type(screen.getByLabelText('Principio activo'), 'Ibuprofeno');
    await userEvent.type(screen.getByLabelText('Concentración'), '400 mg');
    await userEvent.type(screen.getByLabelText('Forma farmacéutica'), 'Tableta');
    await userEvent.clear(screen.getByLabelText('Precio de venta (Bs.)'));
    await userEvent.type(screen.getByLabelText('Precio de venta (Bs.)'), '2.2');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(crear).toHaveBeenCalledWith(expect.objectContaining({ codigoBarras: '7701000009', nombreComercial: 'Ibuprofeno', precioVentaBase: 2.2 })));
    expect(await screen.findByText('Medicamento guardado')).toBeInTheDocument();
  });

  it('el inventario muestra el semaforo con texto, el stock bloqueado y despliega los lotes con su kardex', async () => {
    simularApi({
      'GET /inventario': () => ({ cuerpo: [ITEM] }),
      'GET /lotes': () => ({ cuerpo: [LOTE] }),
      'GET /kardex/7': () => ({ cuerpo: { lote: LOTE, movimientos: [{ id: '1', tipo: 'RECEPCION', cantidad: 4, stockResultante: 4, referencia: null, usuarioNombre: null, fechaHora: '2026-11-16T10:00:00Z' }] } }),
    }, BODEGA);
    montar('/inventario', true);
    expect(await screen.findByText('Paracetamol Bago')).toBeInTheDocument();
    expect(screen.getByText(/Bajo el mínimo/)).toBeInTheDocument();
    expect(screen.getAllByText(/Rojo/).length).toBeGreaterThan(0); // el color tiene nombre: no depende solo del tono
    await userEvent.click(screen.getByRole('button', { name: /Ver lotes/ }));
    expect(await screen.findByText('L001-A')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Kárdex' }));
    expect(await screen.findByText('RECEPCION')).toBeInTheDocument();
  });

  it('la recepcion muestra el motivo cuando el servidor rechaza un lote con menos de 6 meses', async () => {
    simularApi({
      'GET /inventario': () => ({ cuerpo: [] }),
      'GET /medicamentos': () => ({ cuerpo: [MED] }),
      'POST /lotes': () => ({ status: 422, cuerpo: { codigo: 'LOTE_VIDA_UTIL_INSUFICIENTE', mensaje: 'Rechazo sanitario: el lote vence en menos de 6 meses' } }),
    }, BODEGA);
    montar('/inventario', true);
    await userEvent.click(await screen.findByRole('button', { name: 'Recibir lote' }));
    await userEvent.type(await screen.findByLabelText('N.º de lote'), 'X-1');
    await userEvent.type(screen.getByLabelText('Fabricación'), '2026-01-01');
    await userEvent.type(screen.getByLabelText('Vencimiento'), '2027-01-01');
    const formulario = screen.getByRole('form', { name: 'Recibir lote' });
    await userEvent.click(within(formulario).getByRole('button', { name: 'Recibir lote' }));
    expect(await screen.findByText(/vence en menos de 6 meses/)).toBeInTheDocument();
  });

  it('el auxiliar no ve el boton de recibir lotes ni el menu de transferencias', async () => {
    simularApi({ 'GET /inventario': () => ({ cuerpo: [ITEM] }) }, AUXILIAR);
    montar('/inventario', true);
    expect(await screen.findByText('Paracetamol Bago')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Recibir lote' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Transferencias' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Sucursal')).not.toBeInTheDocument(); // rol local: sin selector de sucursal
  });

  it('las alertas se listan y se atienden', async () => {
    const alerta = { id: 3, tipo: 'STOCK_BAJO', nivel: 'ROJO', sucursalNombre: 'Centro', medicamentoNombre: 'Ambroxol', mensaje: 'Stock bajo el minimo: Ambroxol (Centro) tiene 4, limite 10', estado: 'ABIERTA', creadaEn: '2026-11-16T10:00:00Z' };
    const atender = vi.fn((_c: unknown) => ({ cuerpo: { ...alerta, estado: 'ATENDIDA' } }));
    simularApi({ 'GET /alertas': () => ({ cuerpo: [alerta] }), 'PUT /alertas/3/atender': atender }, BODEGA);
    montar('/alertas', true);
    expect(await screen.findByText(/Stock bajo el minimo: Ambroxol/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Atender' }));
    await waitFor(() => expect(atender).toHaveBeenCalled());
  });

  it('transferencias: cada rol ve solo el paso que puede ejecutar y la guia indica si la firma es valida', async () => {
    const t = { id: 5, estado: 'DESPACHADA', origenId: 1, origenNombre: 'Equipetrol', destinoId: 2, destinoNombre: 'Calacoto', fechaSolicitud: '2026-11-16T10:00:00Z', guiaRemision: 'GR-2026-000005', items: [{ medicamentoId: 1, medicamentoNombre: 'Paracetamol Bago', cantidad: 50 }] };
    const guia = { numero: 'GR-2026-000005', fechaDespacho: '2026-11-16T12:00:00Z', origen: { id: 1, nombre: 'Equipetrol' }, destino: { id: 2, nombre: 'Calacoto' }, lotes: [{ medicamentoId: 1, numeroLote: 'L001-A', fechaVencimiento: '2026-12-01', cantidad: 50 }], firma: 'abc', firmaValida: false };
    simularApi({ 'GET /transferencias': () => ({ cuerpo: [t] }), 'GET /transferencias/5/guia': () => ({ cuerpo: guia }) }, BODEGA);
    montar('/transferencias', true);
    expect(await screen.findByText('Paracetamol Bago × 50')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Recibir' })).not.toBeInTheDocument(); // la bodega despacha, no recibe
    await userEvent.click(screen.getByRole('button', { name: 'Guía de Remisión' }));
    expect(await screen.findByText(/Firma NO válida/)).toBeInTheDocument();
  });

  it('transferencias: el administrador de sucursal puede recibir lo despachado', async () => {
    const t = { id: 5, estado: 'DESPACHADA', origenId: 1, origenNombre: 'Equipetrol', destinoId: 2, destinoNombre: 'Calacoto', fechaSolicitud: '2026-11-16T10:00:00Z', guiaRemision: 'GR-2026-000005', items: [{ medicamentoId: 1, medicamentoNombre: 'Paracetamol Bago', cantidad: 50 }] };
    const recibir = vi.fn((_c: unknown) => ({ cuerpo: { ...t, estado: 'RECEPCIONADA' } }));
    simularApi({ 'GET /transferencias': () => ({ cuerpo: [t] }), 'PUT /transferencias/5/recibir': recibir }, JEFE);
    montar('/transferencias', true);
    await userEvent.click(await screen.findByRole('button', { name: 'Recibir' }));
    await waitFor(() => expect(recibir).toHaveBeenCalled());
  });
});
