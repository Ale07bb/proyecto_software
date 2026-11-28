import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { CALACOTO, escenario } from './escenario.js';

const NIT = '1020304050';
const proveedorNuevo = (extra = {}) => ({ nit: NIT, razonSocial: 'Drogueria Inti S.A.', contactoNombre: 'Marcela Rojas', telefono: '33411001', email: 'ventas@inti.test', ...extra });
const LOTE_VALIDO = { fechaFabricacion: '2026-06-01', fechaVencimiento: '2028-06-01' };
const LOTE_CORTO = { fechaFabricacion: '2026-06-01', fechaVencimiento: '2027-02-01' }; // vence en menos de 6 meses

/** Entra con los roles de compras y deja un proveedor y un medicamento listos. */
async function mundoDeCompras() {
  const t = escenario();
  await t.entrar('admin', 'ADMINISTRADOR');
  await t.entrar('compras', 'RESP_COMPRAS');
  await t.entrar('bodega', 'ENCARGADO_BODEGA');
  await t.entrar('jefe', 'ADMIN_SUCURSAL');
  await t.entrar('jefe2', 'ADMIN_SUCURSAL', CALACOTO);
  await t.entrar('aux', 'AUXILIAR_FARMACIA');
  await t.entrar('conta', 'CONTADOR');
  const proveedor = t.compras.sembrarProveedor();
  const med = t.med({ nombreComercial: 'Paracetamol', precioVentaBase: 10, stockMinimo: 5, puntoReorden: 20 });
  const crearOrden = (items = [{ medicamentoId: med.id, cantidad: 100, costoUnitario: 7 }], extra = {}) =>
    request(t.app).post('/api/ordenes-compra').set(t.como('compras')).send({ proveedorId: proveedor.id, sucursalId: 1, items, ...extra });
  const recibir = (id: number, lineas: object[], quien = 'bodega') => request(t.app).put(`/api/ordenes-compra/${id}/recibir`).set(t.como(quien)).send({ lineas });
  const linea = (detalleId: number, cantidad: number, extra = {}) => ({ detalleId, numeroLote: 'L-A', cantidad, ...LOTE_VALIDO, ...extra });
  return { ...t, proveedor, med, otroMed: t.med, crearOrden, recibir, linea };
}

describe('A4 - Proveedores (RF-11)', () => {
  it('el NIT es obligatorio, solo digitos y unico', async () => {
    const t = await mundoDeCompras();
    const crear = (cuerpo: object, quien = 'compras') => request(t.app).post('/api/proveedores').set(t.como(quien)).send(cuerpo);
    expect((await crear(proveedorNuevo())).status).toBe(201);
    expect((await crear(proveedorNuevo({ razonSocial: 'Otra razon' }))).status).toBe(409);
    expect((await crear(proveedorNuevo({ nit: 'ABC1234567' }))).status).toBe(400);
    expect((await crear(proveedorNuevo({ nit: '12345' }))).status).toBe(400);
    const { nit: _nit, ...sinNit } = proveedorNuevo();
    expect((await crear(sinNit)).status).toBe(400);
  });

  it('compras gestiona; bodega y contador solo consultan; el auxiliar ni eso', async () => {
    const t = await mundoDeCompras();
    expect((await request(t.app).post('/api/proveedores').set(t.como('bodega')).send(proveedorNuevo())).status).toBe(403);
    expect((await request(t.app).get('/api/proveedores').set(t.como('bodega'))).status).toBe(200);
    expect((await request(t.app).get('/api/proveedores').set(t.como('conta'))).status).toBe(200);
    expect((await request(t.app).get('/api/proveedores').set(t.como('aux'))).status).toBe(403);
  });

  it('el NIT no se cambia y los demas datos si; todo queda en la bitacora', async () => {
    const t = await mundoDeCompras();
    const res = await request(t.app).put(`/api/proveedores/${t.proveedor.id}`).set(t.como('compras')).send({ telefono: '70011223', nit: '9999999999' });
    expect(res.body).toMatchObject({ telefono: '70011223', nit: t.proveedor.nit });
    expect(t.registros.some((r) => r.accion === 'PROVEEDOR_ACTUALIZADO')).toBe(true);
  });

  it('no se da de baja un proveedor con ordenes abiertas hasta cancelarlas', async () => {
    const t = await mundoDeCompras();
    const orden = (await t.crearOrden()).body;
    const baja = () => request(t.app).put(`/api/proveedores/${t.proveedor.id}`).set(t.como('compras')).send({ estado: 'INACTIVO' });
    expect((await baja()).status).toBe(409);
    await request(t.app).put(`/api/ordenes-compra/${orden.id}/cancelar`).set(t.como('compras'));
    expect((await baja()).body.estado).toBe('INACTIVO');
    expect((await t.crearOrden()).status).toBe(409); // y ya no se le puede comprar
  });
});

describe('A4 - Ordenes de compra (RF-12)', () => {
  it('se crea PENDIENTE con numero, total y margen por linea', async () => {
    const t = await mundoDeCompras();
    const res = await t.crearOrden();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ numero: 'OC-2026-000001', estado: 'PENDIENTE', total: 700, proveedorNombre: t.proveedor.razonSocial });
    expect(res.body.items[0]).toMatchObject({ cantidadPedida: 100, pendiente: 100, margen: 0.4286 });
  });

  it('rechaza medicamentos repetidos, productos de baja y a quien no gestiona compras', async () => {
    const t = await mundoDeCompras();
    const item = { medicamentoId: t.med.id, cantidad: 5, costoUnitario: 3 };
    expect((await t.crearOrden([item, item])).status).toBe(400);
    const baja = t.otroMed({ estado: 'INACTIVO' });
    expect((await t.crearOrden([{ ...item, medicamentoId: baja.id }])).status).toBe(409);
    expect((await request(t.app).post('/api/ordenes-compra').set(t.como('bodega')).send({ proveedorId: t.proveedor.id, sucursalId: 1, items: [item] })).status).toBe(403);
    expect((await t.crearOrden([])).status).toBe(400);
  });

  it('la recepcion puede ser parcial: crea el lote, deja kardex con el numero de orden y la orden en PARCIAL', async () => {
    const t = await mundoDeCompras();
    const orden = (await t.crearOrden()).body;
    const res = await t.recibir(orden.id, [t.linea(orden.items[0].id, 60)]);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ estado: 'PARCIAL' });
    expect(res.body.items[0]).toMatchObject({ cantidadRecibida: 60, pendiente: 40 });
    const lote = [...t.mundo.lotes.values()][0]!;
    expect(lote).toMatchObject({ medicamentoId: t.med.id, sucursalId: 1, stockActual: 60, costoUnitario: 7 });
    expect(t.mundo.movimientos[0]).toMatchObject({ tipo: 'RECEPCION', cantidad: 60, referencia: 'OC-2026-000001' });
  });

  it('al completar lo pedido queda RECIBIDA, suma al mismo lote y emite "compra.recibida" con el valor recibido', async () => {
    const t = await mundoDeCompras();
    const orden = (await t.crearOrden()).body;
    const detalle = orden.items[0].id;
    await t.recibir(orden.id, [t.linea(detalle, 60)]);
    const res = await t.recibir(orden.id, [t.linea(detalle, 40)]);
    expect(res.body).toMatchObject({ estado: 'RECIBIDA' });
    expect(res.body.fechaCierre).not.toBeNull();
    expect([...t.mundo.lotes.values()]).toHaveLength(1);
    expect([...t.mundo.lotes.values()][0]!.stockActual).toBe(100);
    expect(t.eventosRecibidos).toHaveLength(2);
    expect(t.eventosRecibidos[1]).toMatchObject({ ordenId: orden.id, numero: 'OC-2026-000001', proveedorId: t.proveedor.id, sucursalId: 1, total: 280 });
    expect(t.eventosRecibidos[1]!.lineas).toEqual([{ medicamentoId: t.med.id, numeroLote: 'L-A', cantidad: 40, costoUnitario: 7 }]);
    expect((await t.recibir(orden.id, [t.linea(detalle, 1)])).status).toBe(409); // ya cerrada
  });

  it('no se puede recibir mas de lo pedido', async () => {
    const t = await mundoDeCompras();
    const orden = (await t.crearOrden()).body;
    const res = await t.recibir(orden.id, [t.linea(orden.items[0].id, 101)]);
    expect(res.status).toBe(422);
    expect(res.body.codigo).toBe('RECEPCION_EXCEDE_PEDIDO');
    expect(res.body.detalle).toMatchObject({ pendiente: 100, recibido: 101 });
    expect(t.mundo.lotes.size).toBe(0);
  });

  it('rechaza el lote con menos de 6 meses de vida util y no guarda nada de la recepcion', async () => {
    const t = await mundoDeCompras();
    const otro = t.otroMed({ nombreComercial: 'Ibuprofeno' });
    const orden = (await t.crearOrden([{ medicamentoId: t.med.id, cantidad: 10, costoUnitario: 7 }, { medicamentoId: otro.id, cantidad: 10, costoUnitario: 2 }])).body;
    const res = await t.recibir(orden.id, [t.linea(orden.items[0].id, 10), t.linea(orden.items[1].id, 10, LOTE_CORTO)]);
    expect(res.status).toBe(422);
    expect(res.body.codigo).toBe('LOTE_VIDA_UTIL_INSUFICIENTE');
    expect(t.mundo.lotes.size).toBe(0); // ni siquiera el primer lote, que era valido
    expect((await request(t.app).get(`/api/ordenes-compra/${orden.id}`).set(t.como('compras'))).body.estado).toBe('PENDIENTE');
    expect(t.lineasLog.some((l) => l.level === 40 && String(l.msg).includes('menos de 6 meses'))).toBe(true);
    expect(t.eventosRecibidos).toHaveLength(0);
  });

  it('un renglon no se repite dentro de la misma recepcion ni se acepta uno ajeno a la orden', async () => {
    const t = await mundoDeCompras();
    const orden = (await t.crearOrden()).body;
    const d = orden.items[0].id;
    expect((await t.recibir(orden.id, [t.linea(d, 5), t.linea(d, 5, { numeroLote: 'L-B' })])).status).toBe(400);
    expect((await t.recibir(orden.id, [t.linea(9999, 5)])).status).toBe(400);
  });

  it('cancelar deja lo ya recibido en el inventario y cierra la orden', async () => {
    const t = await mundoDeCompras();
    const orden = (await t.crearOrden()).body;
    await t.recibir(orden.id, [t.linea(orden.items[0].id, 30)]);
    const res = await request(t.app).put(`/api/ordenes-compra/${orden.id}/cancelar`).set(t.como('compras'));
    expect(res.body.estado).toBe('CANCELADA');
    expect([...t.mundo.lotes.values()][0]!.stockActual).toBe(30);
    expect((await t.recibir(orden.id, [t.linea(orden.items[0].id, 1)])).status).toBe(409);
    expect((await request(t.app).put(`/api/ordenes-compra/${orden.id}/cancelar`).set(t.como('compras'))).status).toBe(409);
  });

  it('el administrador de sucursal solo ve las ordenes de su sucursal y solo recibe donde trabaja', async () => {
    const t = await mundoDeCompras();
    const aqui = (await t.crearOrden()).body;
    const alla = (await t.crearOrden(undefined, { sucursalId: 2 })).body;
    const lista = await request(t.app).get('/api/ordenes-compra').set(t.como('jefe'));
    expect(lista.body.map((o: { id: number }) => o.id)).toEqual([aqui.id]);
    expect((await request(t.app).get('/api/ordenes-compra?sucursalId=2').set(t.como('jefe'))).status).toBe(403);
    expect((await request(t.app).get(`/api/ordenes-compra/${alla.id}`).set(t.como('jefe'))).status).toBe(403);
    expect((await request(t.app).get('/api/ordenes-compra').set(t.como('conta'))).body).toHaveLength(2);
    // La bodega de la sucursal 1 no puede recibir en la 2; el administrador si.
    expect((await t.recibir(alla.id, [t.linea(alla.items[0].id, 5)])).status).toBe(403);
    expect((await t.recibir(alla.id, [t.linea(alla.items[0].id, 5)], 'admin')).status).toBe(200);
  });

  it('el auxiliar no puede ver ni operar ordenes', async () => {
    const t = await mundoDeCompras();
    expect((await request(t.app).get('/api/ordenes-compra').set(t.como('aux'))).status).toBe(403);
    expect((await request(t.app).get('/api/ordenes-compra')).status).toBe(401);
  });
});

describe('A4 - Reposicion sugerida (W04 3)', () => {
  it('sugiere lo que llego al punto de reorden, lo ordena por urgencia y deja de sugerirlo cuando ya viene en camino', async () => {
    const t = await mundoDeCompras();
    t.mundo.sembrarLote({ medicamentoId: t.med.id, sucursalId: 1, numeroLote: 'L-1', fechaVencimiento: '2028-01-01', stockActual: 4 });
    const lleno = t.otroMed({ puntoReorden: 10 });
    t.mundo.sembrarLote({ medicamentoId: lleno.id, sucursalId: 1, numeroLote: 'L-2', fechaVencimiento: '2028-01-01', stockActual: 50 });

    const sugerida = async () => (await request(t.app).get('/api/reposicion/sugerida?sucursalId=1').set(t.como('compras'))).body;
    const antes = await sugerida();
    expect(antes).toHaveLength(1);
    expect(antes[0]).toMatchObject({ medicamentoId: t.med.id, stockDisponible: 4, enCamino: 0, cantidadSugerida: 36, urgencia: 'CRITICA', proveedorSugeridoId: null });

    await t.crearOrden([{ medicamentoId: t.med.id, cantidad: 36, costoUnitario: 7 }]);
    expect(await sugerida()).toEqual([]); // lo pedido cubre la necesidad
  });

  it('los lotes vencidos no cuentan como stock y la sugerencia propone el ultimo proveedor y costo', async () => {
    const t = await mundoDeCompras();
    t.mundo.sembrarLote({ medicamentoId: t.med.id, sucursalId: 1, numeroLote: 'L-V', fechaVencimiento: '2026-11-01', stockActual: 500 });
    const orden = (await t.crearOrden([{ medicamentoId: t.med.id, cantidad: 5, costoUnitario: 7.5 }])).body;
    await request(t.app).put(`/api/ordenes-compra/${orden.id}/cancelar`).set(t.como('compras'));
    const fila = (await request(t.app).get('/api/reposicion/sugerida?sucursalId=1').set(t.como('compras'))).body[0];
    expect(fila).toMatchObject({ stockDisponible: 0, cantidadSugerida: 40, proveedorSugeridoId: null });
    const aprobada = (await t.crearOrden([{ medicamentoId: t.med.id, cantidad: 20, costoUnitario: 7.5 }])).body;
    expect(aprobada.estado).toBe('PENDIENTE');
    expect((await request(t.app).get('/api/reposicion/sugerida?sucursalId=1').set(t.como('compras'))).body[0]).toMatchObject({ enCamino: 20, cantidadSugerida: 20, proveedorSugeridoId: t.proveedor.id, costoReferencia: 7.5 });
  });

  it('el administrador de sucursal solo ve la reposicion de la suya', async () => {
    const t = await mundoDeCompras();
    const res = await request(t.app).get('/api/reposicion/sugerida').set(t.como('jefe'));
    expect(res.body.every((f: { sucursalId: number }) => f.sucursalId === 1)).toBe(true);
    expect((await request(t.app).get('/api/reposicion/sugerida?sucursalId=2').set(t.como('jefe'))).status).toBe(403);
  });
});

describe('A4 - Precios y margen (W04 4)', () => {
  it('lista costo de referencia y margen; fijar el precio recalcula y queda en la bitacora', async () => {
    const t = await mundoDeCompras();
    t.mundo.sembrarLote({ medicamentoId: t.med.id, sucursalId: 1, numeroLote: 'L-1', fechaVencimiento: '2028-01-01', stockActual: 10, costoUnitario: 4 });
    t.mundo.sembrarLote({ medicamentoId: t.med.id, sucursalId: 2, numeroLote: 'L-2', fechaVencimiento: '2028-01-01', stockActual: 30, costoUnitario: 8 });
    const fila = async () => (await request(t.app).get('/api/precios?texto=parace').set(t.como('compras'))).body[0];
    expect(await fila()).toMatchObject({ precioVentaBase: 10, costoReferencia: 7, margen: 0.4286, bajoCosto: false });

    const res = await request(t.app).put(`/api/medicamentos/${t.med.id}/precio`).set(t.como('compras')).send({ precioVentaBase: 14 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ precioVentaBase: 14, margen: 1 });
    expect(t.registros.find((r) => r.accion === 'PRECIO_ACTUALIZADO')?.detalle).toMatchObject({ antes: 10, despues: 14 });
  });

  it('vender por debajo del costo se permite pero se marca y se avisa en el log', async () => {
    const t = await mundoDeCompras();
    t.mundo.sembrarLote({ medicamentoId: t.med.id, sucursalId: 1, numeroLote: 'L-1', fechaVencimiento: '2028-01-01', stockActual: 10, costoUnitario: 8 });
    const res = await request(t.app).put(`/api/medicamentos/${t.med.id}/precio`).set(t.como('compras')).send({ precioVentaBase: 6 });
    expect(res.body).toMatchObject({ bajoCosto: true, margen: -0.25 });
    expect(t.lineasLog.some((l) => l.level === 40 && String(l.msg).includes('por debajo del costo'))).toBe(true);
  });

  it('sin costo conocido el margen es nulo; precios invalidos y roles sin permiso se rechazan', async () => {
    const t = await mundoDeCompras();
    expect((await request(t.app).get('/api/precios').set(t.como('compras'))).body[0]).toMatchObject({ costoReferencia: null, margen: null });
    expect((await request(t.app).put(`/api/medicamentos/${t.med.id}/precio`).set(t.como('compras')).send({ precioVentaBase: 0 })).status).toBe(400);
    expect((await request(t.app).put(`/api/medicamentos/${t.med.id}/precio`).set(t.como('compras')).send({ precioVentaBase: -3 })).status).toBe(400);
    expect((await request(t.app).put(`/api/medicamentos/${t.med.id}/precio`).set(t.como('bodega')).send({ precioVentaBase: 5 })).status).toBe(403);
    expect((await request(t.app).put('/api/medicamentos/999/precio').set(t.como('compras')).send({ precioVentaBase: 5 })).status).toBe(404);
    expect((await request(t.app).get('/api/precios').set(t.como('aux'))).status).toBe(403);
  });
});
