import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { calcularTotales, subtotalLinea } from '../src/services/ventas.reglas.js';
import { CALACOTO, escenario } from './escenario.js';

describe('A5 - reglas de venta (centavos exactos)', () => {
  it('IVA 13 % y IT 3 % sobre el precio; el neto es el 87 %', () => {
    expect(calcularTotales([100])).toEqual({ totalBruto: 100, iva: 13, it: 3, totalNeto: 87 });
  });

  it('no acumula errores de coma flotante', () => {
    expect(subtotalLinea(0.1, 3)).toBe(0.3);
    expect(calcularTotales([0.1, 0.2])).toEqual({ totalBruto: 0.3, iva: 0.04, it: 0.01, totalNeto: 0.26 });
  });

  it('una venta vacia suma cero', () => {
    expect(calcularTotales([])).toEqual({ totalBruto: 0, iva: 0, it: 0, totalNeto: 0 });
  });
});

async function mostrador() {
  const t = escenario();
  await t.entrar('admin', 'ADMINISTRADOR');
  await t.entrar('cajero', 'AUXILIAR_FARMACIA');
  await t.entrar('jefe', 'ADMIN_SUCURSAL');
  await t.entrar('jefe2', 'ADMIN_SUCURSAL', CALACOTO);
  await t.entrar('conta', 'CONTADOR');
  await t.entrar('bodega', 'ENCARGADO_BODEGA');
  const med = t.med({ nombreComercial: 'Paracetamol', precioVentaBase: 10 });
  const lote = (numeroLote: string, fechaVencimiento: string, stockActual: number, extra = {}) =>
    t.mundo.sembrarLote({ medicamentoId: med.id, sucursalId: 1, numeroLote, fechaVencimiento, stockActual, costoUnitario: 4, ...extra });
  const vender = (items: object[], quien = 'cajero') => request(t.app).post('/api/ventas').set(t.como(quien)).send({ items });
  const stock = (loteId: number) => t.mundo.lotes.get(loteId)!.stockActual;
  return { ...t, med, otroMed: t.med, lote, vender, stock };
}

describe('A5 - Ventas (RF-08 a RF-10, CP-04)', () => {
  it('vende del lote que vence primero y calcula IVA, IT, neto y numero de factura', async () => {
    const t = await mostrador();
    const tarde = t.lote('TARDE', '2028-06-01', 50);
    const temprano = t.lote('TEMPRANO', '2027-06-01', 50);
    const res = await t.vender([{ medicamentoId: t.med.id, cantidad: 3 }]);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ nroFactura: 'F-2026-000001', estado: 'COMPLETADA', totalBruto: 30, iva: 3.9, it: 0.9, totalNeto: 26.1, sucursalId: 1 });
    expect(res.body.lineas).toMatchObject([{ numeroLote: 'TEMPRANO', cantidad: 3, precioUnitario: 10, subtotal: 30 }]);
    expect([t.stock(temprano.id), t.stock(tarde.id)]).toEqual([47, 50]);
    expect(t.mundo.movimientos.at(-1)).toMatchObject({ tipo: 'SALIDA_VENTA', cantidad: -3, referencia: 'F-2026-000001' });
  });

  it('si un lote no alcanza, completa con el siguiente por FEFO y el escaneo repetido suma', async () => {
    const t = await mostrador();
    const a = t.lote('A', '2027-06-01', 4);
    const b = t.lote('B', '2027-09-01', 10);
    const res = await t.vender([{ medicamentoId: t.med.id, cantidad: 3 }, { medicamentoId: t.med.id, cantidad: 3 }]);
    expect(res.body.lineas.map((l: { numeroLote: string; cantidad: number }) => [l.numeroLote, l.cantidad])).toEqual([['A', 4], ['B', 2]]);
    expect(res.body.totalBruto).toBe(60);
    expect([t.stock(a.id), t.stock(b.id)]).toEqual([0, 8]);
  });

  it('nunca vende de un lote vencido o en cuarentena', async () => {
    const t = await mostrador();
    t.lote('VENCIDO', '2026-11-01', 100);
    t.lote('BLOQUEADO', '2028-01-01', 100, { estado: 'CUARENTENA_BAJA' });
    const sano = t.lote('SANO', '2028-06-01', 5);
    expect((await t.vender([{ medicamentoId: t.med.id, cantidad: 6 }])).body).toMatchObject({ codigo: 'STOCK_INSUFICIENTE', detalle: { disponible: 5, solicitado: 6 } });
    expect((await t.vender([{ medicamentoId: t.med.id, cantidad: 5 }])).status).toBe(201);
    expect(t.stock(sano.id)).toBe(0);
  });

  it('un rechazo no descuenta nada de ningun producto y queda en el log', async () => {
    const t = await mostrador();
    const otro = t.otroMed({ nombreComercial: 'Ibuprofeno' });
    const a = t.lote('A', '2028-06-01', 10);
    const res = await t.vender([{ medicamentoId: t.med.id, cantidad: 5 }, { medicamentoId: otro.id, cantidad: 1 }]);
    expect(res.status).toBe(409);
    expect(t.stock(a.id)).toBe(10);
    expect(t.ventas.ventas.size).toBe(0);
    expect(t.lineasLog.some((l) => l.level === 40 && String(l.msg).includes('stock insuficiente'))).toBe(true);
  });

  it('el cajero y el jefe de sucursal solo venden en su sucursal; el administrador, en cualquiera', async () => {
    const t = await mostrador();
    t.lote('A', '2028-06-01', 10);
    t.mundo.sembrarLote({ medicamentoId: t.med.id, sucursalId: 2, numeroLote: 'C', fechaVencimiento: '2028-06-01', stockActual: 10 });
    const item = { medicamentoId: t.med.id, cantidad: 1 };
    const enOtra = (quien: string) => request(t.app).post('/api/ventas').set(t.como(quien)).send({ sucursalId: 2, items: [item] });
    expect((await enOtra('cajero')).status).toBe(403);
    expect((await enOtra('jefe')).status).toBe(403);
    expect((await t.vender([item], 'jefe')).status).toBe(201);
    expect((await enOtra('admin')).status).toBe(201);
  });

  it('valida el cuerpo y los permisos: bodega y contador no venden', async () => {
    const t = await mostrador();
    t.lote('A', '2028-06-01', 10);
    expect((await t.vender([])).status).toBe(400);
    expect((await t.vender([{ medicamentoId: t.med.id, cantidad: 0 }])).status).toBe(400);
    expect((await t.vender([{ medicamentoId: 999, cantidad: 1 }])).status).toBe(404);
    expect((await t.vender([{ medicamentoId: t.med.id, cantidad: 1 }], 'bodega')).status).toBe(403);
    expect((await t.vender([{ medicamentoId: t.med.id, cantidad: 1 }], 'conta')).status).toBe(403);
  });

  it('emite "venta.confirmada" con los montos y el costo de lo vendido', async () => {
    const t = await mostrador();
    t.lote('A', '2028-06-01', 10);
    await t.vender([{ medicamentoId: t.med.id, cantidad: 5 }]);
    expect(t.eventosVenta).toHaveLength(1);
    expect(t.eventosVenta[0]!.evento).toMatchObject({ nroFactura: 'F-2026-000001', totalBruto: 50, iva: 6.5, it: 1.5, totalNeto: 43.5, costoVentas: 20 });
    expect(t.registros.some((r) => r.accion === 'VENTA_CONFIRMADA')).toBe(true);
  });
});

describe('A5 - Comprobante y anulacion (RF-09, RF-10, CP-05)', () => {
  it('el comprobante trae emisor, lineas y totales; el contador lo consulta pero no vende', async () => {
    const t = await mostrador();
    t.lote('A', '2028-06-01', 10);
    const venta = (await t.vender([{ medicamentoId: t.med.id, cantidad: 2 }])).body;
    const c = await request(t.app).get(`/api/ventas/${venta.id}/comprobante`).set(t.como('conta'));
    expect(c.status).toBe(200);
    expect(c.body).toMatchObject({ nroFactura: venta.nroFactura, totalBruto: 20, emisor: { razonSocial: 'FARMACORP S.A.', sucursal: 'Equipetrol' } });
    expect((await request(t.app).get('/api/ventas/999').set(t.como('conta'))).status).toBe(404);
  });

  it('anular devuelve cada unidad a su lote de origen, deja kardex con el motivo y emite "venta.anulada"', async () => {
    const t = await mostrador();
    const a = t.lote('A', '2027-06-01', 4);
    const b = t.lote('B', '2027-09-01', 10);
    const venta = (await t.vender([{ medicamentoId: t.med.id, cantidad: 6 }])).body;
    expect([t.stock(a.id), t.stock(b.id)]).toEqual([0, 8]);
    const res = await request(t.app).post(`/api/ventas/${venta.id}/anular`).set(t.como('jefe')).send({ motivo: 'Error de digitacion' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ estado: 'ANULADA', motivoAnulacion: 'Error de digitacion' });
    expect([t.stock(a.id), t.stock(b.id)]).toEqual([4, 10]);
    expect(t.mundo.movimientos.at(-1)).toMatchObject({ tipo: 'ANULACION_VENTA', cantidad: 2, referencia: venta.nroFactura, motivo: 'Error de digitacion' });
    expect(t.eventosVenta.map((e) => e.tipo)).toEqual(['confirmada', 'anulada']);
    expect(t.registros.some((r) => r.accion === 'VENTA_ANULADA')).toBe(true);
  });

  it('exige motivo, no anula dos veces y respeta permiso y sucursal', async () => {
    const t = await mostrador();
    t.lote('A', '2028-06-01', 10);
    const venta = (await t.vender([{ medicamentoId: t.med.id, cantidad: 1 }])).body;
    const anular = (quien: string, cuerpo: object = { motivo: 'Cliente se arrepintio' }) => request(t.app).post(`/api/ventas/${venta.id}/anular`).set(t.como(quien)).send(cuerpo);
    expect((await anular('jefe', {})).status).toBe(400);
    expect((await anular('jefe', { motivo: 'no' })).status).toBe(400);
    expect((await anular('cajero')).status).toBe(403); // vender no es anular
    expect((await anular('jefe2')).status).toBe(403); // otra sucursal
    expect((await anular('jefe')).status).toBe(200);
    expect((await anular('jefe')).status).toBe(409);
  });

  it('el historial de un rol local solo muestra su sucursal', async () => {
    const t = await mostrador();
    t.lote('A', '2028-06-01', 10);
    await t.vender([{ medicamentoId: t.med.id, cantidad: 1 }]);
    expect((await request(t.app).get('/api/ventas').set(t.como('jefe'))).body).toHaveLength(1);
    expect((await request(t.app).get('/api/ventas').set(t.como('jefe2'))).body).toHaveLength(0);
    expect((await request(t.app).get('/api/ventas?sucursalId=1').set(t.como('jefe2'))).status).toBe(403);
    expect((await request(t.app).get('/api/ventas').set(t.como('bodega'))).status).toBe(403);
  });
});
