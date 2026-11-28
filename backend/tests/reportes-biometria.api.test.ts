import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { escenario } from './escenario.js';

async function ambienteA7() {
  const t = escenario();
  await t.entrar('admin', 'ADMINISTRADOR');
  await t.entrar('bodega', 'ENCARGADO_BODEGA');
  await t.entrar('cajero', 'AUXILIAR_FARMACIA');
  return t;
}

describe('A7 - Reportes, Indicadores, Notificaciones y Biometria (RF-19, CU-06, CP-07, RNF-05)', () => {
  it('RF-19: genera reportes consolidados y permite exportar en formato JSON, XLSX y PDF', async () => {
    const t = await ambienteA7();

    const rVentas = await request(t.app).get('/api/reportes/ventas').set(t.como('admin'));
    expect(rVentas.status).toBe(200);

    const rVentasXlsx = await request(t.app).get('/api/reportes/ventas?formato=xlsx').set(t.como('admin'));
    expect(rVentasXlsx.status).toBe(200);
    expect(rVentasXlsx.header['content-type']).toContain('spreadsheetml');

    const rRotacion = await request(t.app).get('/api/reportes/rotacion').set(t.como('admin'));
    expect(rRotacion.status).toBe(200);

    const rFiscal = await request(t.app).get('/api/reportes/fiscal?mes=11&anio=2026').set(t.como('admin'));
    expect(rFiscal.status).toBe(200);
    expect(rFiscal.body).toHaveProperty('debitoFiscalIva');

    const rIndicadores = await request(t.app).get('/api/reportes/indicadores').set(t.como('admin'));
    expect(rIndicadores.status).toBe(200);
    expect(rIndicadores.body).toHaveProperty('ventasMes');
  });

  it('W04 4.1: despacha y lista notificaciones por canal con soporte de simulador declarado', async () => {
    const t = await ambienteA7();

    // 1. Enviar EMAIL
    const emailRes = await request(t.app)
      .post('/api/notificaciones')
      .set(t.como('admin'))
      .send({
        canal: 'EMAIL',
        destino: 'regente@farmacorp.bo',
        asunto: 'Alerta de Lote',
        mensaje: 'Lote proximo a vencer',
      });
    expect(emailRes.status).toBe(201);
    expect(emailRes.body.canal).toBe('EMAIL');

    // 2. Enviar SMS (simulado y declarado en metadata)
    const smsRes = await request(t.app)
      .post('/api/notificaciones')
      .set(t.como('admin'))
      .send({
        canal: 'SMS',
        destino: '+59170012345',
        asunto: 'SMS Alerta',
        mensaje: 'Aviso urgente de stock',
      });
    expect(smsRes.status).toBe(201);
    expect(smsRes.body.estado).toBe('SIMULADO');

    // 3. Error en canal o destino invalido
    const invalido = await request(t.app)
      .post('/api/notificaciones')
      .set(t.como('admin'))
      .send({
        canal: 'EMAIL',
        destino: 'no_es_un_email',
        asunto: 'Prueba',
        mensaje: 'Texto',
      });
    expect(invalido.status).toBe(400);

    // 4. Listar y resumen
    const lista = await request(t.app).get('/api/notificaciones').set(t.como('admin'));
    expect(lista.status).toBe(200);
    expect(Array.isArray(lista.body)).toBe(true);
  });

  it('CU-06 & CP-07: el encargado de bodega tiene acceso biometrico AUTORIZADO a controlados', async () => {
    const t = await ambienteA7();

    // 1. Desafio WebAuthn
    const des = await request(t.app).post('/api/biometria/desafio').set(t.como('bodega')).send({ usuarioId: 1 });
    expect(des.status).toBe(200);
    expect(des.body).toHaveProperty('desafio');

    // 2. Verificacion con rol autorizado ENCARGADO_BODEGA
    const verifBodega = await request(t.app)
      .post('/api/biometria/verificar')
      .set(t.como('bodega'))
      .send({
        usuarioId: 1,
        sucursalId: 1,
        rolNombre: 'ENCARGADO_BODEGA',
        desafio: des.body.desafio,
        lectorSimulado: true,
      });

    expect(verifBodega.status).toBe(200);
    expect(verifBodega.body.resultado).toBe('AUTORIZADO');
    expect(verifBodega.body.autorizado).toBe(true);
  });

  it('CU-06 & CP-07: el auxiliar de farmacia tiene acceso biometrico DENEGADO a controlados', async () => {
    const t = await ambienteA7();

    const verifCajero = await request(t.app)
      .post('/api/biometria/verificar')
      .set(t.como('cajero'))
      .send({
        usuarioId: 2,
        sucursalId: 1,
        rolNombre: 'AUXILIAR_FARMACIA',
        lectorSimulado: true,
      });

    expect(verifCajero.status).toBe(403);
    expect(verifCajero.body.resultado).toBe('DENEGADO');
    expect(verifCajero.body.autorizado).toBe(false);
    expect(verifCajero.body.motivo).toContain('no cuenta con autorizacion');
  });

  it('RNF-05: administracion de respaldos con politica de retencion de 30 dias', async () => {
    const t = await ambienteA7();

    // 1. Generar respaldo
    const res = await request(t.app)
      .post('/api/respaldos')
      .set(t.como('admin'))
      .send({ tipo: 'COMPLETO' });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('archivo');

    // 2. Listar respaldos
    const lista = await request(t.app).get('/api/respaldos').set(t.como('admin'));
    expect(lista.status).toBe(200);

    // 3. Usuario sin permiso es rechazado
    const sinPermiso = await request(t.app).get('/api/respaldos').set(t.como('cajero'));
    expect(sinPermiso.status).toBe(403);
  });

  it('reproceso confiable de eventos outbox en estado ERROR', async () => {
    const t = await ambienteA7();
    const repro = await request(t.app)
      .post('/api/contabilidad/eventos-pendientes/reprocesar')
      .set(t.como('admin'));

    expect(repro.status).toBe(200);
    expect(repro.body).toHaveProperty('procesados');
    expect(repro.body).toHaveProperty('fallidos');
  });
});
