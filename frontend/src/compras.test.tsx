import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { montar, simularApi, usuario } from './test-utils';

const COMPRAS = usuario('RESP_COMPRAS', ['catalogo:ver', 'inventario:ver', 'compras:ver', 'compras:gestionar', 'compras:recibir']);
const BODEGA = usuario('ENCARGADO_BODEGA', ['catalogo:ver', 'inventario:ver', 'compras:ver', 'compras:recibir']);
const CONTADOR = usuario('CONTADOR', ['compras:ver']);
const JEFE = usuario('ADMIN_SUCURSAL', ['catalogo:ver', 'inventario:ver', 'compras:ver']);
const AUXILIAR = usuario('AUXILIAR_FARMACIA', ['catalogo:ver', 'inventario:ver']);

const PROVEEDOR = { id: 1, nit: '1020304050', razonSocial: 'Drogueria Inti S.A.', contactoNombre: 'Marcela Rojas', telefono: '33411001', email: 'ventas@inti.test', estado: 'ACTIVO' };
const MED = { id: 1, codigoBarras: '7701000001', nombreComercial: 'Paracetamol Bago', principioActivo: 'Paracetamol', concentracion: '500 mg', formaFarmaceutica: 'Tableta', precioVentaBase: 10, stockMinimo: 5, puntoReorden: 20, registroSanitario: null, estado: 'ACTIVO' };
const ITEM = { id: 11, medicamentoId: 1, medicamentoNombre: 'Paracetamol Bago', codigoBarras: '7701000001', precioVentaBase: 10, cantidadPedida: 100, cantidadRecibida: 60, pendiente: 40, costoUnitario: 7, margen: 0.4286 };
const ORDEN = { id: 5, numero: 'OC-2026-000005', estado: 'PARCIAL', proveedorId: 1, proveedorNombre: 'Drogueria Inti S.A.', sucursalId: 1, sucursalNombre: 'Equipetrol', fechaCreacion: '2026-11-16T15:00:00Z', fechaCierre: null, total: 700, items: [ITEM] };
const SUGERENCIA = { sucursalId: 1, sucursalNombre: 'Equipetrol', medicamentoId: 1, medicamentoNombre: 'Paracetamol Bago', codigoBarras: '7701000001', stockDisponible: 4, stockMinimo: 5, puntoReorden: 20, enCamino: 0, cantidadSugerida: 36, urgencia: 'CRITICA', proveedorSugeridoId: 1, proveedorSugeridoNombre: 'Drogueria Inti S.A.', costoReferencia: 7 };
const PRECIO = { medicamentoId: 1, codigoBarras: '7701000001', nombreComercial: 'Paracetamol Bago', precioVentaBase: 10, costoReferencia: 7, margen: 0.4286, bajoCosto: false };

describe('Pantallas del lote A4 - compras', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('el menu de compras aparece solo a quien tiene compras:ver', async () => {
    simularApi({}, AUXILIAR);
    const { unmount } = montar('/', true);
    expect(await screen.findByRole('link', { name: 'Catálogo' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Compras' })).not.toBeInTheDocument();
    unmount();
    simularApi({}, CONTADOR);
    montar('/', true);
    expect(await screen.findByRole('link', { name: 'Compras' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Proveedores' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Precios' })).toBeInTheDocument();
  });

  describe('proveedores', () => {
    it('compras crea un proveedor y el contador solo lo consulta', async () => {
      const crear = vi.fn((_c: unknown) => ({ status: 201, cuerpo: PROVEEDOR }));
      simularApi({ 'GET /proveedores': () => ({ cuerpo: [PROVEEDOR] }), 'POST /proveedores': crear }, COMPRAS);
      montar('/proveedores', true);
      await userEvent.click(await screen.findByRole('button', { name: 'Nuevo proveedor' }));
      await userEvent.type(screen.getByLabelText('NIT'), '1020304060');
      await userEvent.type(screen.getByLabelText('Razón social'), 'Bago de Bolivia');
      await userEvent.type(screen.getByLabelText('Persona de contacto'), 'Ricardo Tapia');
      await userEvent.type(screen.getByLabelText('Teléfono'), '22411002');
      await userEvent.type(screen.getByLabelText('Correo electrónico'), 'pedidos@bago.test');
      await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
      await waitFor(() => expect(crear).toHaveBeenCalledWith({ nit: '1020304060', razonSocial: 'Bago de Bolivia', contactoNombre: 'Ricardo Tapia', telefono: '22411002', email: 'pedidos@bago.test' }));
      expect(await screen.findByText('Proveedor guardado')).toBeInTheDocument();
    });

    it('muestra el motivo si el NIT ya existe', async () => {
      simularApi({
        'GET /proveedores': () => ({ cuerpo: [] }),
        'POST /proveedores': () => ({ status: 409, cuerpo: { codigo: 'CONFLICTO', mensaje: 'Ya existe un proveedor con ese NIT' } }),
      }, COMPRAS);
      montar('/proveedores', true);
      await userEvent.click(await screen.findByRole('button', { name: 'Nuevo proveedor' }));
      await userEvent.type(screen.getByLabelText('NIT'), '1020304050');
      await userEvent.type(screen.getByLabelText('Razón social'), 'X');
      await userEvent.type(screen.getByLabelText('Persona de contacto'), 'X');
      await userEvent.type(screen.getByLabelText('Teléfono'), '70000000');
      await userEvent.type(screen.getByLabelText('Correo electrónico'), 'x@x.test');
      await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
      expect(await screen.findByText(/Ya existe un proveedor con ese NIT/)).toBeInTheDocument();
    });

    it('sin compras:gestionar no hay botones de alta, edicion ni baja', async () => {
      simularApi({ 'GET /proveedores': () => ({ cuerpo: [PROVEEDOR] }) }, CONTADOR);
      montar('/proveedores', true);
      expect(await screen.findByText('Drogueria Inti S.A.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Nuevo proveedor' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Dar de baja' })).not.toBeInTheDocument();
    });
  });

  describe('ordenes de compra', () => {
    it('lista el estado con texto y despliega el detalle con costo y margen', async () => {
      simularApi({ 'GET /ordenes-compra': () => ({ cuerpo: [ORDEN] }) }, CONTADOR);
      montar('/compras', true);
      expect(await screen.findByText('OC-2026-000005')).toBeInTheDocument();
      expect(screen.getAllByText('Recibida parcialmente').length).toBeGreaterThan(0);
      await userEvent.click(screen.getByRole('button', { name: 'Ver detalle' }));
      expect(await screen.findByText('42.9 %')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Registrar recepción' })).not.toBeInTheDocument(); // el contador solo ve
      expect(screen.queryByRole('button', { name: 'Cancelar orden' })).not.toBeInTheDocument();
    });

    it('la bodega registra la recepcion y solo se envian los renglones que llegaron', async () => {
      const recibir = vi.fn((_c: unknown) => ({ cuerpo: { ...ORDEN, estado: 'RECIBIDA' } }));
      const otro = { ...ITEM, id: 12, medicamentoId: 2, medicamentoNombre: 'Ibuprofeno Mk', cantidadRecibida: 0, pendiente: 20, cantidadPedida: 20 };
      simularApi({ 'GET /ordenes-compra': () => ({ cuerpo: [{ ...ORDEN, items: [ITEM, otro] }] }), 'PUT /ordenes-compra/5/recibir': recibir }, BODEGA);
      montar('/compras', true);
      await userEvent.click(await screen.findByRole('button', { name: 'Ver detalle' }));
      const cantidad = await screen.findByLabelText('Cantidad a recibir — Paracetamol Bago');
      await userEvent.clear(cantidad);
      await userEvent.type(cantidad, '40');
      await userEvent.type(screen.getByLabelText('N.º de lote — Paracetamol Bago'), 'L-77');
      await userEvent.type(screen.getByLabelText('Fabricación — Paracetamol Bago'), '2026-06-01');
      await userEvent.type(screen.getByLabelText('Vencimiento — Paracetamol Bago'), '2028-06-01');
      await userEvent.click(screen.getByRole('button', { name: 'Registrar recepción' }));
      await waitFor(() => expect(recibir).toHaveBeenCalledWith({ lineas: [{ detalleId: 11, numeroLote: 'L-77', fechaFabricacion: '2026-06-01', fechaVencimiento: '2028-06-01', cantidad: 40 }] }));
      expect(await screen.findByText('Recepción registrada')).toBeInTheDocument();
    });

    it('sin cantidad no se envia nada y se explica por que', async () => {
      const recibir = vi.fn((_c: unknown) => ({ cuerpo: ORDEN }));
      simularApi({ 'GET /ordenes-compra': () => ({ cuerpo: [ORDEN] }), 'PUT /ordenes-compra/5/recibir': recibir }, BODEGA);
      montar('/compras', true);
      await userEvent.click(await screen.findByRole('button', { name: 'Ver detalle' }));
      await userEvent.click(await screen.findByRole('button', { name: 'Registrar recepción' }));
      expect(await screen.findByText(/al menos un producto/)).toBeInTheDocument();
      expect(recibir).not.toHaveBeenCalled();
    });

    it('muestra el rechazo del servidor cuando el lote vence en menos de 6 meses', async () => {
      simularApi({
        'GET /ordenes-compra': () => ({ cuerpo: [ORDEN] }),
        'PUT /ordenes-compra/5/recibir': () => ({ status: 422, cuerpo: { codigo: 'LOTE_VIDA_UTIL_INSUFICIENTE', mensaje: 'Rechazo sanitario: el lote vence en menos de 6 meses' } }),
      }, BODEGA);
      montar('/compras', true);
      await userEvent.click(await screen.findByRole('button', { name: 'Ver detalle' }));
      const cantidad = await screen.findByLabelText('Cantidad a recibir — Paracetamol Bago');
      await userEvent.clear(cantidad);
      await userEvent.type(cantidad, '10');
      await userEvent.type(screen.getByLabelText('N.º de lote — Paracetamol Bago'), 'CORTO');
      await userEvent.type(screen.getByLabelText('Fabricación — Paracetamol Bago'), '2026-06-01');
      await userEvent.type(screen.getByLabelText('Vencimiento — Paracetamol Bago'), '2027-02-01');
      await userEvent.click(screen.getByRole('button', { name: 'Registrar recepción' }));
      expect(await screen.findByText(/vence en menos de 6 meses/)).toBeInTheDocument();
    });

    it('compras crea una orden con proveedor, sucursal y renglones', async () => {
      const crear = vi.fn((_c: unknown) => ({ status: 201, cuerpo: ORDEN }));
      simularApi({
        'GET /ordenes-compra': () => ({ cuerpo: [] }), 'GET /proveedores': () => ({ cuerpo: [PROVEEDOR] }), 'GET /medicamentos': () => ({ cuerpo: [MED] }),
        'POST /ordenes-compra': crear,
      }, COMPRAS);
      montar('/compras', true);
      await userEvent.click(await screen.findByRole('button', { name: 'Nueva orden' }));
      await screen.findByRole('option', { name: /Paracetamol Bago/ });
      const cantidad = screen.getByLabelText('Cantidad 1');
      await userEvent.clear(cantidad);
      await userEvent.type(cantidad, '100');
      await userEvent.clear(screen.getByLabelText('Costo unitario (Bs.) 1'));
      await userEvent.type(screen.getByLabelText('Costo unitario (Bs.) 1'), '7');
      expect(screen.getByText('Total (Bs.): 700.00')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Crear orden' }));
      await waitFor(() => expect(crear).toHaveBeenCalledWith({ proveedorId: 1, sucursalId: 1, items: [{ medicamentoId: 1, cantidad: 100, costoUnitario: 7 }] }));
      expect(await screen.findByText('Orden de compra creada')).toBeInTheDocument();
    });

    it('cancelar una orden pide confirmacion', async () => {
      const cancelar = vi.fn((_c: unknown) => ({ cuerpo: { ...ORDEN, estado: 'CANCELADA' } }));
      simularApi({ 'GET /ordenes-compra': () => ({ cuerpo: [ORDEN] }), 'PUT /ordenes-compra/5/cancelar': cancelar }, COMPRAS);
      vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
      montar('/compras', true);
      await userEvent.click(await screen.findByRole('button', { name: 'Ver detalle' }));
      await userEvent.click(await screen.findByRole('button', { name: 'Cancelar orden' }));
      expect(cancelar).not.toHaveBeenCalled();
      await userEvent.click(screen.getByRole('button', { name: 'Cancelar orden' }));
      await waitFor(() => expect(cancelar).toHaveBeenCalled());
    });
  });

  describe('reposicion sugerida', () => {
    it('genera la orden con lo sugerido, el proveedor habitual y el costo de referencia', async () => {
      const crear = vi.fn((_c: unknown) => ({ status: 201, cuerpo: ORDEN }));
      simularApi({ 'GET /reposicion/sugerida': () => ({ cuerpo: [SUGERENCIA] }), 'GET /proveedores': () => ({ cuerpo: [PROVEEDOR] }), 'POST /ordenes-compra': crear }, COMPRAS);
      montar('/reposicion', true);
      expect(await screen.findByText('Paracetamol Bago')).toBeInTheDocument();
      expect(screen.getByText(/Crítica/)).toBeInTheDocument(); // la urgencia tiene nombre, no solo color
      await userEvent.click(screen.getByRole('button', { name: 'Generar orden' }));
      await waitFor(() => expect(crear).toHaveBeenCalledWith({ proveedorId: 1, sucursalId: 1, items: [{ medicamentoId: 1, cantidad: 36, costoUnitario: 7 }] }));
      expect(await screen.findByText('Orden generada')).toBeInTheDocument();
    });

    it('un renglon desmarcado no entra en la orden y sin renglones no se genera', async () => {
      const crear = vi.fn((_c: unknown) => ({ status: 201, cuerpo: ORDEN }));
      simularApi({ 'GET /reposicion/sugerida': () => ({ cuerpo: [SUGERENCIA] }), 'GET /proveedores': () => ({ cuerpo: [PROVEEDOR] }), 'POST /ordenes-compra': crear }, COMPRAS);
      montar('/reposicion', true);
      await userEvent.click(await screen.findByRole('checkbox', { name: 'Incluir Paracetamol Bago' }));
      await userEvent.click(screen.getByRole('button', { name: 'Generar orden' }));
      expect(await screen.findByText('Seleccione al menos un producto')).toBeInTheDocument();
      expect(crear).not.toHaveBeenCalled();
    });

    it('si falta el costo de un producto se pide antes de generar', async () => {
      const crear = vi.fn((_c: unknown) => ({ status: 201, cuerpo: ORDEN }));
      simularApi({ 'GET /reposicion/sugerida': () => ({ cuerpo: [{ ...SUGERENCIA, costoReferencia: null }] }), 'GET /proveedores': () => ({ cuerpo: [PROVEEDOR] }), 'POST /ordenes-compra': crear }, COMPRAS);
      montar('/reposicion', true);
      await userEvent.click(await screen.findByRole('button', { name: 'Generar orden' }));
      expect(await screen.findByText(/costo unitario de cada producto/)).toBeInTheDocument();
      expect(crear).not.toHaveBeenCalled();
    });

    it('quien solo ve no tiene boton ni selector de proveedor, y el rol local no elige sucursal', async () => {
      simularApi({ 'GET /reposicion/sugerida': () => ({ cuerpo: [SUGERENCIA] }), 'GET /proveedores': () => ({ cuerpo: [PROVEEDOR] }) }, JEFE);
      montar('/reposicion', true);
      expect(await screen.findByText('Paracetamol Bago')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Generar orden' })).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Proveedor')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Sucursal')).not.toBeInTheDocument();
    });

    it('avisa cuando no hay nada que reponer', async () => {
      simularApi({ 'GET /reposicion/sugerida': () => ({ cuerpo: [] }), 'GET /proveedores': () => ({ cuerpo: [] }) }, COMPRAS);
      montar('/reposicion', true);
      expect(await screen.findByText('Nada que reponer en esta sucursal')).toBeInTheDocument();
    });
  });

  describe('precios y margenes', () => {
    it('muestra costo y margen, y marca con texto lo que se vende bajo el costo', async () => {
      const bajo = { ...PRECIO, medicamentoId: 2, codigoBarras: '7701000002', nombreComercial: 'Ibuprofeno Mk', precioVentaBase: 6, costoReferencia: 8, margen: -0.25, bajoCosto: true };
      const sinCosto = { ...PRECIO, medicamentoId: 3, codigoBarras: '7701000003', nombreComercial: 'Nuevo', costoReferencia: null, margen: null };
      simularApi({ 'GET /precios': () => ({ cuerpo: [PRECIO, bajo, sinCosto] }) }, CONTADOR);
      montar('/precios', true);
      expect(await screen.findByText('42.9 %')).toBeInTheDocument();
      expect(screen.getByText(/-25.0 % · Bajo el costo/)).toBeInTheDocument();
      expect(screen.getByText('Sin costo')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Cambiar precio' })).not.toBeInTheDocument();
    });

    it('compras cambia el precio y se vuelve a pedir la lista', async () => {
      const guardar = vi.fn((_c: unknown) => ({ cuerpo: { ...PRECIO, precioVentaBase: 14, margen: 1 } }));
      simularApi({ 'GET /precios': () => ({ cuerpo: [PRECIO] }), 'PUT /medicamentos/1/precio': guardar }, COMPRAS);
      montar('/precios', true);
      await userEvent.click(await screen.findByRole('button', { name: 'Cambiar precio' }));
      const campo = screen.getByLabelText('Precio de venta (Bs.) Paracetamol Bago');
      await userEvent.clear(campo);
      await userEvent.type(campo, '14');
      const fila = screen.getByRole('row', { name: /Paracetamol Bago/ });
      await userEvent.click(within(fila).getByRole('button', { name: 'Guardar' }));
      await waitFor(() => expect(guardar).toHaveBeenCalledWith({ precioVentaBase: 14 }));
      expect(await screen.findByText('Precio actualizado')).toBeInTheDocument();
    });
  });
});
