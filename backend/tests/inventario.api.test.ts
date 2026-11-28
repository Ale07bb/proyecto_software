import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { CALACOTO, escenario } from './escenario.js';

const recepcion = (medicamentoId: number, sucursalId: number, extra = {}) => ({
  medicamentoId, sucursalId, numeroLote: 'L-001', fechaFabricacion: '2026-06-01', fechaVencimiento: '2028-06-01', cantidad: 100, costoUnitario: 4, ...extra,
});

describe('A3 - Catalogo de medicamentos (RF-01, RF-02)', () => {
  it('el administrador gestiona el catalogo y el auxiliar solo lo consulta', async () => {
    const t = escenario();
    await t.entrar('admin', 'ADMINISTRADOR');
    await t.entrar('aux', 'AUXILIAR_FARMACIA');
    const nuevo = { codigoBarras: '7771234', nombreComercial: 'Paracetamol', principioActivo: 'Paracetamol', concentracion: '500 mg', formaFarmaceutica: 'Tableta', precioVentaBase: 2.5, stockMinimo: 10, puntoReorden: 20 };
    const creado = await request(t.app).post('/api/medicamentos').set(t.como('admin')).send(nuevo);
    expect(creado.status).toBe(201);
    expect((await request(t.app).post('/api/medicamentos').set(t.como('admin')).send(nuevo)).status).toBe(409);
    expect((await request(t.app).post('/api/medicamentos').set(t.como('aux')).send({ ...nuevo, codigoBarras: '7771235' })).status).toBe(403);
    expect((await request(t.app).get('/api/medicamentos?texto=parace').set(t.como('aux'))).body).toHaveLength(1);
    expect((await request(t.app).get('/api/medicamentos/codigo/7771234').set(t.como('aux'))).body.nombreComercial).toBe('Paracetamol');
    expect((await request(t.app).get('/api/medicamentos/codigo/0000000').set(t.como('aux'))).status).toBe(404);
    expect(t.registros.some((r) => r.accion === 'MEDICAMENTO_CREADO')).toBe(true);
  });

  it('valida el codigo de barras y que el punto de reorden no sea menor que el minimo', async () => {
    const t = escenario();
    await t.entrar('admin', 'ADMINISTRADOR');
    const base = { nombreComercial: 'X', principioActivo: 'X', concentracion: '1 mg', formaFarmaceutica: 'Tableta', precioVentaBase: 1, stockMinimo: 10, puntoReorden: 5 };
    expect((await request(t.app).post('/api/medicamentos').set(t.como('admin')).send({ ...base, codigoBarras: '777123' })).status).toBe(400);
    expect((await request(t.app).post('/api/medicamentos').set(t.como('admin')).send({ ...base, puntoReorden: 10, codigoBarras: '12' })).status).toBe(400);
  });

  it('la baja es logica y se rechaza mientras haya unidades en inventario', async () => {
    const t = escenario();
    await t.entrar('admin', 'ADMINISTRADOR');
    const m = t.med();
    t.mundo.sembrarLote({ medicamentoId: m.id, sucursalId: 1, numeroLote: 'A', fechaVencimiento: '2028-01-01', stockActual: 5 });
    expect((await request(t.app).delete(`/api/medicamentos/${m.id}`).set(t.como('admin'))).status).toBe(409);
    t.mundo.lotes.get(1)!.stockActual = 0;
    expect((await request(t.app).delete(`/api/medicamentos/${m.id}`).set(t.como('admin'))).status).toBe(204);
    expect(t.mundo.meds.get(m.id)!.estado).toBe('INACTIVO');
  });
});

describe('A3 - Recepcion de lotes (RF-03, CU-01)', () => {
  it('rechaza un lote con menos de 6 meses de vida util y lo deja en el log', async () => {
    const t = escenario();
    await t.entrar('bodega', 'ENCARGADO_BODEGA');
    const m = t.med();
    const res = await request(t.app).post('/api/lotes').set(t.como('bodega')).send(recepcion(m.id, 1, { fechaVencimiento: '2027-05-15' }));
    expect(res.status).toBe(422);
    expect(res.body).toMatchObject({ codigo: 'LOTE_VIDA_UTIL_INSUFICIENTE', detalle: { minimoAceptado: '2027-05-16' } });
    expect(t.mundo.lotes.size).toBe(0);
    expect(t.lineasLog.find((l) => l.msg === 'Lote rechazado por vida util menor a 6 meses')).toMatchObject({ level: 40, vence: '2027-05-15', minimoAceptado: '2027-05-16' });
  });

  it('acepta justo 6 meses, registra kardex y bitacora, y calcula el semaforo', async () => {
    const t = escenario();
    await t.entrar('bodega', 'ENCARGADO_BODEGA');
    const m = t.med();
    const res = await request(t.app).post('/api/lotes').set(t.como('bodega')).send(recepcion(m.id, 1, { fechaVencimiento: '2027-05-16' }));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ stockActual: 100, semaforo: 'VERDE', diasParaVencer: 181 });
    const kardex = await request(t.app).get(`/api/kardex/${res.body.id}`).set(t.como('bodega'));
    expect(kardex.body.movimientos).toMatchObject([{ tipo: 'RECEPCION', cantidad: 100, stockResultante: 100 }]);
    expect(t.registros.some((r) => r.accion === 'LOTE_RECIBIDO')).toBe(true);
  });

  it('una segunda entrega del mismo lote suma stock y promedia el costo; con otro vencimiento es conflicto', async () => {
    const t = escenario();
    await t.entrar('bodega', 'ENCARGADO_BODEGA');
    const m = t.med();
    await request(t.app).post('/api/lotes').set(t.como('bodega')).send(recepcion(m.id, 1));
    const segunda = await request(t.app).post('/api/lotes').set(t.como('bodega')).send(recepcion(m.id, 1, { cantidad: 100, costoUnitario: 6 }));
    expect(segunda.body).toMatchObject({ stockActual: 200, costoUnitario: 5 });
    const otro = await request(t.app).post('/api/lotes').set(t.como('bodega')).send(recepcion(m.id, 1, { fechaVencimiento: '2029-01-01' }));
    expect(otro.status).toBe(409);
  });

  it('valida fechas, permisos y alcance por sucursal', async () => {
    const t = escenario();
    await t.entrar('bodega', 'ENCARGADO_BODEGA');
    await t.entrar('aux', 'AUXILIAR_FARMACIA');
    const m = t.med();
    expect((await request(t.app).post('/api/lotes').set(t.como('bodega')).send(recepcion(m.id, 1, { fechaFabricacion: '2030-01-01' }))).status).toBe(400);
    expect((await request(t.app).post('/api/lotes').set(t.como('bodega')).send(recepcion(m.id, 1, { fechaFabricacion: '2028-06-01' }))).status).toBe(400);
    expect((await request(t.app).post('/api/lotes').set(t.como('bodega')).send(recepcion(m.id, 1, { cantidad: 0 }))).status).toBe(400);
    expect((await request(t.app).post('/api/lotes').set(t.como('aux')).send(recepcion(m.id, 1))).status).toBe(403);
    expect((await request(t.app).post('/api/lotes').set(t.como('bodega')).send(recepcion(m.id, 2))).status).toBe(403);
    expect((await request(t.app).post('/api/lotes').set(t.como('bodega')).send(recepcion(999, 1))).status).toBe(404);
  });
});

describe('A3 - Inventario, semaforo y umbrales (RF-04 a RF-06)', () => {
  it('el inventario separa disponible y bloqueado; el tablero filtra por color', async () => {
    const t = escenario();
    await t.entrar('admin', 'ADMINISTRADOR');
    const m = t.med({ nombreComercial: 'Ibuprofeno' });
    const lote = (n: string, v: string, stock: number) => t.mundo.sembrarLote({ medicamentoId: m.id, sucursalId: 1, numeroLote: n, fechaVencimiento: v, stockActual: stock });
    lote('VENCIDO', '2026-10-01', 7);
    lote('ROJO', '2026-12-01', 10);
    lote('AMAR', '2027-01-15', 20);
    lote('VERDE', '2028-01-01', 30);
    const inv = (await request(t.app).get('/api/inventario?sucursalId=1').set(t.como('admin'))).body;
    expect(inv).toHaveLength(1);
    expect(inv[0]).toMatchObject({ medicamentoNombre: 'Ibuprofeno', stockDisponible: 60, stockBloqueado: 7, lotes: 4, proximoVencimiento: '2026-12-01', semaforo: 'ROJO' });
    const rojos = (await request(t.app).get('/api/lotes/semaforo?semaforo=ROJO').set(t.como('admin'))).body;
    expect(rojos.map((l: { numeroLote: string }) => l.numeroLote)).toEqual(['ROJO']);
    const todos = (await request(t.app).get('/api/lotes/semaforo').set(t.como('admin'))).body;
    expect(todos.map((l: { semaforo: string }) => l.semaforo)).toEqual(['VENCIDO', 'ROJO', 'AMARILLO', 'VERDE']);
  });

  it('los roles locales solo consultan su sucursal; el administrador consulta todas', async () => {
    const t = escenario();
    await t.entrar('aux', 'AUXILIAR_FARMACIA');
    await t.entrar('admin', 'ADMINISTRADOR');
    const m = t.med();
    t.mundo.sembrarLote({ medicamentoId: m.id, sucursalId: 1, numeroLote: 'A', fechaVencimiento: '2028-01-01', stockActual: 5 });
    t.mundo.sembrarLote({ medicamentoId: m.id, sucursalId: 2, numeroLote: 'B', fechaVencimiento: '2028-01-01', stockActual: 9 });
    expect((await request(t.app).get('/api/inventario').set(t.como('aux'))).body).toHaveLength(1);
    expect((await request(t.app).get('/api/inventario?sucursalId=2').set(t.como('aux'))).status).toBe(403);
    expect((await request(t.app).get('/api/inventario').set(t.como('admin'))).body).toHaveLength(2);
    expect((await request(t.app).get('/api/kardex/2').set(t.como('aux'))).status).toBe(403);
  });

  it('fija el umbral minimo y el punto de reorden (y los valida)', async () => {
    const t = escenario();
    await t.entrar('admin', 'ADMINISTRADOR');
    await t.entrar('bodega', 'ENCARGADO_BODEGA');
    const m = t.med();
    t.mundo.sembrarLote({ medicamentoId: m.id, sucursalId: 1, numeroLote: 'A', fechaVencimiento: '2028-01-01', stockActual: 8 });
    expect((await request(t.app).put('/api/stock-minimo').set(t.como('admin')).send({ medicamentoId: m.id, stockMinimo: 10, puntoReorden: 5 })).status).toBe(400);
    expect((await request(t.app).put('/api/stock-minimo').set(t.como('bodega')).send({ medicamentoId: m.id, stockMinimo: 5, puntoReorden: 10 })).status).toBe(403);
    expect((await request(t.app).put('/api/stock-minimo').set(t.como('admin')).send({ medicamentoId: m.id, stockMinimo: 5, puntoReorden: 10 })).status).toBe(204);
    const [fila] = (await request(t.app).get('/api/inventario').set(t.como('admin'))).body;
    expect(fila).toMatchObject({ stockDisponible: 8, bajoMinimo: false, enReorden: true });
  });
});

describe('A3 - Alertas (RF-05, RF-06)', () => {
  it('genera alertas de vencimiento y stock, bloquea vencidos, no duplica y se resuelve al reponer', async () => {
    const t = escenario();
    await t.entrar('admin', 'ADMINISTRADOR');
    const m = t.med({ stockMinimo: 100, puntoReorden: 150 });
    const lote = (n: string, v: string, stock: number) => t.mundo.sembrarLote({ medicamentoId: m.id, sucursalId: 1, numeroLote: n, fechaVencimiento: v, stockActual: stock });
    lote('VENCIDO', '2026-11-16', 7); // vence hoy: ya no se vende
    lote('ROJO', '2026-12-01', 10);
    lote('AMAR', '2027-01-15', 20);
    const primera = await request(t.app).post('/api/alertas/generar').set(t.como('admin'));
    expect(primera.body).toMatchObject({ bloqueados: 1, creadas: 4, resueltas: 0 });
    expect(t.mundo.lotes.get(1)!.estado).toBe('CUARENTENA_BAJA');
    const abiertas = (await request(t.app).get('/api/alertas?estado=ABIERTA').set(t.como('admin'))).body;
    expect(abiertas.map((a: { tipo: string; nivel: string }) => `${a.tipo}:${a.nivel}`).sort()).toEqual([
      'LOTE_VENCIDO:ROJO', 'STOCK_BAJO:ROJO', 'VENCIMIENTO_PROXIMO:AMARILLO', 'VENCIMIENTO_PROXIMO:ROJO',
    ]);
    // Idempotente: otra corrida no duplica.
    expect((await request(t.app).post('/api/alertas/generar').set(t.como('admin'))).body).toMatchObject({ bloqueados: 0, creadas: 0, resueltas: 0 });
    // Se atiende una; la reposicion de stock resuelve la de stock bajo.
    const stock = abiertas.find((a: { tipo: string }) => a.tipo === 'STOCK_BAJO');
    expect((await request(t.app).put(`/api/alertas/${stock.id}/atender`).set(t.como('admin'))).body.estado).toBe('ATENDIDA');
    expect((await request(t.app).put(`/api/alertas/${stock.id}/atender`).set(t.como('admin'))).status).toBe(409);
    lote('NUEVO', '2028-06-01', 500);
    const tercera = await request(t.app).post('/api/alertas/generar').set(t.como('admin'));
    expect(tercera.body.creadas).toBe(0);
    expect(t.mundo.alertas.get(stock.id)!.estado).toBe('RESUELTA');
    expect(t.registros.filter((r) => r.accion === 'LOTE_BLOQUEADO')).toHaveLength(1);
  });

  it('solo el personal de inventario genera y atiende; el auxiliar de otra sucursal no ve las ajenas', async () => {
    const t = escenario();
    await t.entrar('aux', 'AUXILIAR_FARMACIA');
    expect((await request(t.app).post('/api/alertas/generar').set(t.como('aux'))).status).toBe(403);
    expect((await request(t.app).get('/api/alertas?sucursalId=2').set(t.como('aux'))).status).toBe(403);
    expect((await request(t.app).get('/api/alertas').set(t.como('aux'))).status).toBe(200);
  });
});

describe('A3 - Transferencias entre sucursales (RF-07, CU-03)', () => {
  /** Origen: Equipetrol (1) con dos lotes; destino: Calacoto (2). */
  async function conTransferencia() {
    const t = escenario();
    await t.entrar('admin', 'ADMINISTRADOR');
    await t.entrar('bodega', 'ENCARGADO_BODEGA'); // sucursal 1 (origen)
    await t.entrar('jefe', 'ADMIN_SUCURSAL', CALACOTO); // sucursal 2 (destino)
    await t.entrar('bodega2', 'ENCARGADO_BODEGA', CALACOTO);
    const m = t.med({ nombreComercial: 'Amoxicilina' });
    t.mundo.sembrarLote({ medicamentoId: m.id, sucursalId: 1, numeroLote: 'TARDE', fechaVencimiento: '2028-06-01', stockActual: 100 });
    t.mundo.sembrarLote({ medicamentoId: m.id, sucursalId: 1, numeroLote: 'TEMPRANO', fechaVencimiento: '2027-08-01', stockActual: 30 });
    const pedir = (cantidad: number) =>
      request(t.app).post('/api/transferencias').set(t.como('jefe')).send({ origenId: 1, destinoId: 2, items: [{ medicamentoId: m.id, cantidad }] });
    return { ...t, m, pedir };
  }

  it('flujo completo: solicitar, aprobar, despachar (FEFO + guia firmada) y recibir', async () => {
    const t = await conTransferencia();
    const solicitada = await t.pedir(50);
    expect(solicitada.status).toBe(201);
    const id = solicitada.body.id as number;
    expect(solicitada.body.estado).toBe('SOLICITADA');

    expect((await request(t.app).put(`/api/transferencias/${id}/aprobar`).set(t.como('admin'))).body.estado).toBe('APROBADA');
    const despachada = await request(t.app).put(`/api/transferencias/${id}/despachar`).set(t.como('bodega'));
    expect(despachada.body).toMatchObject({ estado: 'DESPACHADA', guiaRemision: `GR-2026-${String(id).padStart(6, '0')}` });
    // FEFO: primero el que vence antes (30 uds) y el resto del otro (20 uds).
    expect(despachada.body.lotes.map((l: { numeroLote: string; cantidad: number }) => [l.numeroLote, l.cantidad]).sort()).toEqual([['TARDE', 20], ['TEMPRANO', 30]]);
    expect([...t.mundo.lotes.values()].filter((l) => l.sucursalId === 1).map((l) => [l.numeroLote, l.stockActual]).sort()).toEqual([['TARDE', 80], ['TEMPRANO', 0]]);

    const guia = (await request(t.app).get(`/api/transferencias/${id}/guia`).set(t.como('jefe'))).body;
    expect(guia).toMatchObject({ numero: despachada.body.guiaRemision, firmaValida: true, origen: { id: 1 }, destino: { id: 2 } });

    const recibida = await request(t.app).put(`/api/transferencias/${id}/recibir`).set(t.como('jefe'));
    expect(recibida.body.estado).toBe('RECEPCIONADA');
    const enDestino = [...t.mundo.lotes.values()].filter((l) => l.sucursalId === 2).map((l) => [l.numeroLote, l.stockActual, l.fechaVencimiento]).sort();
    expect(enDestino).toEqual([['TARDE', 20, '2028-06-01'], ['TEMPRANO', 30, '2027-08-01']]);
    const tipos = t.mundo.movimientos.map((m) => m.tipo);
    expect(tipos.filter((x) => x === 'TRANSFERENCIA_SALIDA')).toHaveLength(2);
    expect(tipos.filter((x) => x === 'TRANSFERENCIA_ENTRADA')).toHaveLength(2);
    expect(t.registros.map((r) => r.accion)).toEqual(expect.arrayContaining(['TRANSFERENCIA_SOLICITADA', 'TRANSFERENCIA_APROBADA', 'TRANSFERENCIA_DESPACHADA', 'TRANSFERENCIA_RECEPCIONADA']));
  });

  it('respeta el orden de estados y la separacion de funciones', async () => {
    const t = await conTransferencia();
    const id = (await t.pedir(10)).body.id as number;
    expect((await request(t.app).put(`/api/transferencias/${id}/despachar`).set(t.como('bodega'))).status).toBe(409); // sin aprobar
    expect((await request(t.app).put(`/api/transferencias/${id}/aprobar`).set(t.como('bodega'))).status).toBe(403); // la bodega no aprueba
    expect((await request(t.app).put(`/api/transferencias/${id}/aprobar`).set(t.como('jefe'))).status).toBe(403); // quien solicita tampoco
    await request(t.app).put(`/api/transferencias/${id}/aprobar`).set(t.como('admin'));
    expect((await request(t.app).put(`/api/transferencias/${id}/aprobar`).set(t.como('admin'))).status).toBe(409);
    expect((await request(t.app).get(`/api/transferencias/${id}/guia`).set(t.como('jefe'))).status).toBe(409); // aun sin guia
    expect((await request(t.app).put(`/api/transferencias/${id}/despachar`).set(t.como('bodega2'))).status).toBe(403); // bodega del destino no despacha
    await request(t.app).put(`/api/transferencias/${id}/despachar`).set(t.como('bodega'));
    expect((await request(t.app).put(`/api/transferencias/${id}/despachar`).set(t.como('bodega'))).status).toBe(409); // doble despacho
    expect((await request(t.app).put(`/api/transferencias/${id}/recibir`).set(t.como('bodega'))).status).toBe(403); // el origen no recibe
  });

  it('rechaza solicitudes invalidas: mismo origen y destino, stock insuficiente y destino ajeno', async () => {
    const t = await conTransferencia();
    const misma = await request(t.app).post('/api/transferencias').set(t.como('jefe')).send({ origenId: 2, destinoId: 2, items: [{ medicamentoId: t.m.id, cantidad: 1 }] });
    expect(misma.status).toBe(400);
    const mucho = await t.pedir(131);
    expect(mucho.status).toBe(409);
    expect(mucho.body).toMatchObject({ codigo: 'STOCK_INSUFICIENTE', detalle: { disponible: 130, solicitado: 131 } });
    const ajeno = await request(t.app).post('/api/transferencias').set(t.como('jefe')).send({ origenId: 2, destinoId: 1, items: [{ medicamentoId: t.m.id, cantidad: 1 }] });
    expect(ajeno.status).toBe(403);
    expect((await request(t.app).post('/api/transferencias').set(t.como('bodega')).send({ origenId: 1, destinoId: 2, items: [] })).status).toBe(403);
  });

  it('no despacha lotes vencidos: el stock vencido no cuenta como disponible', async () => {
    const t = await conTransferencia();
    t.mundo.lotes.get(1)!.stockActual = 0; // se agota el lote TARDE
    t.mundo.lotes.get(2)!.fechaVencimiento = '2026-11-16'; // TEMPRANO vence hoy
    const res = await t.pedir(1);
    expect(res.status).toBe(409);
    expect(res.body.detalle.disponible).toBe(0);
  });

  it('un rol local solo ve las transferencias de su sucursal; los ajenos reciben 403', async () => {
    const t = await conTransferencia();
    await t.entrar('aux', 'AUXILIAR_FARMACIA');
    const id = (await t.pedir(5)).body.id as number;
    expect((await request(t.app).get('/api/transferencias').set(t.como('jefe'))).body).toHaveLength(1);
    expect((await request(t.app).get('/api/transferencias').set(t.como('aux'))).status).toBe(403); // el auxiliar no tiene inventario... de transferencias
    expect((await request(t.app).get(`/api/transferencias/${id}`).set(t.como('bodega'))).status).toBe(200); // origen
    const disp = await request(t.app).get(`/api/inventario/disponibilidad/${t.m.id}`).set(t.como('jefe'));
    expect(disp.body).toEqual([{ sucursalId: 1, sucursalNombre: 'Equipetrol', disponible: 130 }]);
  });
});
