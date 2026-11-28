import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CALACOTO, escenario } from './escenario.js';
import { sucursales } from './fakes.js';

describe('Caja Blanca: Aislamiento Multisucursal y Conservación Atómica de Inventario (RF-07, CU-03)', () => {
  beforeAll(() => {
    if (!sucursales.some((s) => s.id === 3)) {
      sucursales.push({ id: 3, nombre: 'Centro', ciudad: 'Santa Cruz', direccion: 'Calle Libertad', telefono: '33000002', estado: 'ACTIVA' });
    }
  });

  afterAll(() => {
    const idx = sucursales.findIndex((s) => s.id === 3);
    if (idx !== -1) sucursales.splice(idx, 1);
  });

  async function setupTransferencia(cantidad = 15) {
    const t = escenario();
    await t.entrar('admin', 'ADMINISTRADOR');
    await t.entrar('jefeorigen', 'ADMIN_SUCURSAL', { sucursalId: 1, sucursalNombre: 'Equipetrol' }); // Administrador local Equipetrol
    await t.entrar('bodega', 'ENCARGADO_BODEGA'); // sucursal 1 (Equipetrol)
    await t.entrar('jefe', 'ADMIN_SUCURSAL', CALACOTO); // sucursal 2 (Calacoto)
    await t.entrar('centro', 'ADMIN_SUCURSAL', { sucursalId: 3, sucursalNombre: 'Centro' }); // sucursal 3 (Centro)

    const m = t.med();
    // Lote 1 vence antes (2027-01-01), Lote 2 vence despues (2027-06-01)
    t.mundo.sembrarLote({ medicamentoId: m.id, sucursalId: 1, numeroLote: 'LOTE-FEFO-01', fechaVencimiento: '2027-01-01', stockActual: 10, costoUnitario: 8.5 });
    t.mundo.sembrarLote({ medicamentoId: m.id, sucursalId: 1, numeroLote: 'LOTE-FEFO-02', fechaVencimiento: '2027-06-01', stockActual: 10, costoUnitario: 9.0 });

    // Solicitar transferencia desde Calacoto (2) pidiendo mercadería a Equipetrol (1)
    const sol = await request(t.app)
      .post('/api/transferencias')
      .set(t.como('jefe'))
      .send({ origenId: 1, destinoId: 2, observacion: 'Reposición urgente', items: [{ medicamentoId: m.id, cantidad }] });

    expect(sol.status).toBe(201);
    const id = sol.body.id as number;

    return { t, m, id, cantidad };
  }

  it('a) Tercera sucursal (Centro) no ve ni puede consultar transferencia ajena (Equipetrol -> Calacoto)', async () => {
    const { t, id } = await setupTransferencia();

    // 1. En el listado general, la tercera sucursal NO debe ver la transferencia ajena
    const resListar = await request(t.app).get('/api/transferencias').set(t.como('centro'));
    expect(resListar.status).toBe(200);
    const idsVisibles = resListar.body.map((tr: { id: number }) => tr.id);
    expect(idsVisibles).not.toContain(id);

    // 2. Si intenta consultar directamente por ID, el backend responde 403 Forbidden
    const resDetalle = await request(t.app).get(`/api/transferencias/${id}`).set(t.como('centro'));
    expect(resDetalle.status).toBe(403);
    expect(resDetalle.body.mensaje).toMatch(/Solo puede consultar transferencias de su sucursal/i);

    // 3. Los participantes directos (origen y destino) y el Administrador SÍ pueden verla
    const resOrigen = await request(t.app).get(`/api/transferencias/${id}`).set(t.como('bodega'));
    expect(resOrigen.status).toBe(200);
    expect(resOrigen.body.id).toBe(id);

    const resDestino = await request(t.app).get(`/api/transferencias/${id}`).set(t.como('jefe'));
    expect(resDestino.status).toBe(200);

    const resAdmin = await request(t.app).get(`/api/transferencias/${id}`).set(t.como('admin'));
    expect(resAdmin.status).toBe(200);
  });

  it('b) Bloqueos estrictos: Origen no puede autorrecibir y Destino no puede despachar', async () => {
    const { t, id } = await setupTransferencia();

    // Aprobar la transferencia por el Administrador
    const resAprobar = await request(t.app).put(`/api/transferencias/${id}/aprobar`).set(t.como('admin'));
    expect(resAprobar.status).toBe(200);

    // Intentar despachar desde el destino (Calacoto) debe fallar con 403
    const resDespachoIlegal = await request(t.app).put(`/api/transferencias/${id}/despachar`).set(t.como('jefe'));
    expect(resDespachoIlegal.status).toBe(403);

    // Despacho legal por la bodega de origen (Equipetrol)
    const resDespacho = await request(t.app).put(`/api/transferencias/${id}/despachar`).set(t.como('bodega'));
    expect(resDespacho.status).toBe(200);
    expect(resDespacho.body.estado).toBe('DESPACHADA');

    // Intentar autorrecibir desde el origen (Equipetrol) con rol que tiene permiso de recibir
    const resRecibirOrigen = await request(t.app).put(`/api/transferencias/${id}/recibir`).set(t.como('jefeorigen'));
    expect(resRecibirOrigen.status).toBe(403);
    expect(resRecibirOrigen.body.mensaje).toMatch(/Solo puede recibir en su sucursal/i);

    // Intentar recibir por un rol sin permiso (bodega de origen) da 403 por RBAC
    const resRecibirBodega = await request(t.app).put(`/api/transferencias/${id}/recibir`).set(t.como('bodega'));
    expect(resRecibirBodega.status).toBe(403);

    // Tercera sucursal intentando recibir también recibe 403
    const resRecibirTercera = await request(t.app).put(`/api/transferencias/${id}/recibir`).set(t.como('centro'));
    expect(resRecibirTercera.status).toBe(403);
  });

  it('c) Cuadre atómico de saldos: FEFO estricto en origen, creación en destino y balance conservado', async () => {
    const { t, m, id, cantidad } = await setupTransferencia(15);

    // Stock inicial total de la empresa = 20 uds (10 en LOTE-FEFO-01 + 10 en LOTE-FEFO-02, todas en sucursal 1)
    const stockInicialEmpresa = await t.mundo.repoMedicamentos.stockTotal(m.id);
    expect(stockInicialEmpresa).toBe(20);

    // 1. Aprobar
    await request(t.app).put(`/api/transferencias/${id}/aprobar`).set(t.como('admin'));

    // 2. Despachar (descuenta 15 uds del origen: 10 del primer lote que vence + 5 del segundo)
    const despachada = await request(t.app).put(`/api/transferencias/${id}/despachar`).set(t.como('bodega'));
    expect(despachada.status).toBe(200);

    // Inspeccionar lotes de origen
    const lotesOrigen = await t.mundo.repoInventario.listarLotes({ sucursalId: 1, medicamentoId: m.id });
    const l1Origen = lotesOrigen.find((l) => l.numeroLote === 'LOTE-FEFO-01')!;
    const l2Origen = lotesOrigen.find((l) => l.numeroLote === 'LOTE-FEFO-02')!;
    expect(l1Origen.stockActual).toBe(0); // 10 - 10 = 0
    expect(l2Origen.stockActual).toBe(5); // 10 - 5 = 5

    // Guía de remisión emitida con firma HMAC-SHA256
    const guiaRes = await request(t.app).get(`/api/transferencias/${id}/guia`).set(t.como('jefe'));
    expect(guiaRes.status).toBe(200);
    expect(guiaRes.body.firmaValida).toBe(true);
    expect(guiaRes.body.lotes).toHaveLength(2);

    // 3. Recibir en destino (crea o incrementa lotes en Calacoto, sucursal 2)
    const recibida = await request(t.app).put(`/api/transferencias/${id}/recibir`).set(t.como('jefe'));
    expect(recibida.status).toBe(200);
    expect(recibida.body.estado).toBe('RECEPCIONADA');

    // Inspeccionar lotes en destino
    const lotesDestino = await t.mundo.repoInventario.listarLotes({ sucursalId: 2, medicamentoId: m.id });
    const l1Destino = lotesDestino.find((l) => l.numeroLote === 'LOTE-FEFO-01')!;
    const l2Destino = lotesDestino.find((l) => l.numeroLote === 'LOTE-FEFO-02')!;

    expect(l1Destino).toBeDefined();
    expect(l1Destino.stockActual).toBe(10);
    expect(l1Destino.fechaVencimiento).toBe('2027-01-01');

    expect(l2Destino).toBeDefined();
    expect(l2Destino.stockActual).toBe(5);
    expect(l2Destino.fechaVencimiento).toBe('2027-06-01');

    // Balance total conservado: 5 (origen) + 15 (destino) = 20 unidades
    const stockFinalOrigen = lotesOrigen.reduce((acc, l) => acc + l.stockActual, 0);
    const stockFinalDestino = lotesDestino.reduce((acc, l) => acc + l.stockActual, 0);
    expect(stockFinalOrigen + stockFinalDestino).toBe(stockInicialEmpresa);
    expect(stockFinalDestino).toBe(cantidad);
  });
});
