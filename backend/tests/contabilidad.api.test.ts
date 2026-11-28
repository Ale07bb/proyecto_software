import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { escenario } from './escenario.js';

async function ambienteContable() {
  const t = escenario();
  await t.entrar('admin', 'ADMINISTRADOR');
  await t.entrar('conta', 'CONTADOR');
  await t.entrar('cajero', 'AUXILIAR_FARMACIA');
  await t.entrar('bodega', 'ENCARGADO_BODEGA');
  return t;
}

describe('A6 - Sistema contable web (RF-13 a RF-17, CU-05, CP-06)', () => {
  it('RF-13: lista el plan de cuentas en 5 niveles y permite crear una nueva cuenta', async () => {
    const t = await ambienteContable();
    const res = await request(t.app).get('/api/contabilidad/cuentas').set(t.como('conta'));
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(14);

    const caja = res.body.find((c: { codigo: string }) => c.codigo === '1.1.1.01');
    expect(caja).toMatchObject({ nombre: 'Caja Moneda Nacional', nivel: 5, tipo: 'ACTIVO', aceptaMovimiento: true });

    // Crear subcuenta
    const nueva = await request(t.app)
      .post('/api/contabilidad/cuentas')
      .set(t.como('conta'))
      .send({ codigo: '1.1.1.03', nombre: 'Caja Chica Sucursal', nivel: 5, tipo: 'ACTIVO', aceptaMovimiento: true });
    expect(nueva.status).toBe(201);
    expect(nueva.body.codigo).toBe('1.1.1.03');

    // Código duplicado da conflicto 409
    const dup = await request(t.app)
      .post('/api/contabilidad/cuentas')
      .set(t.como('conta'))
      .send({ codigo: '1.1.1.03', nombre: 'Otra Caja', nivel: 5, tipo: 'ACTIVO', aceptaMovimiento: true });
    expect(dup.status).toBe(409);
  });

  it('RF-14: registra comprobante manual cuadrado y rechaza comprobante descuadrado o en cuenta no imputable', async () => {
    const t = await ambienteContable();
    const cuentas = (await request(t.app).get('/api/contabilidad/cuentas').set(t.como('conta'))).body;
    const cCaja = cuentas.find((c: { codigo: string }) => c.codigo === '1.1.1.01')!;
    const cCapital = cuentas.find((c: { codigo: string }) => c.codigo === '3.1.1.01')!;
    const cActivoGrupo = cuentas.find((c: { codigo: string }) => c.codigo === '1.1')!; // nivel 2, no imputable

    // 1. Comprobante cuadrado (Aporte de capital)
    const resOk = await request(t.app)
      .post('/api/contabilidad/comprobantes')
      .set(t.como('conta'))
      .send({
        sucursalId: 1,
        fechaContable: '2026-05-10',
        tipo: 'INGRESO',
        glosa: 'Aporte inicial de capital en efectivo',
        lineas: [
          { cuentaId: cCaja.id, debe: 50000, haber: 0, glosaLinea: 'Depósito a caja' },
          { cuentaId: cCapital.id, debe: 0, haber: 50000, glosaLinea: 'Aporte de socios' },
        ],
      });
    expect(resOk.status).toBe(201);
    expect(resOk.body).toMatchObject({
      nroComprobante: expect.stringMatching(/^CI-2026-\d{6}$/),
      tipo: 'INGRESO',
      totalDebe: 50000,
      totalHaber: 50000,
      estado: 'VALIDO',
    });

    // 2. Comprobante descuadrado (Debe != Haber)
    const resDescuadrado = await request(t.app)
      .post('/api/contabilidad/comprobantes')
      .set(t.como('conta'))
      .send({
        sucursalId: 1,
        fechaContable: '2026-05-10',
        tipo: 'INGRESO',
        glosa: 'Comprobante roto',
        lineas: [
          { cuentaId: cCaja.id, debe: 50000, haber: 0 },
          { cuentaId: cCapital.id, debe: 0, haber: 40000 },
        ],
      });
    expect(resDescuadrado.status).toBe(422);
    expect(resDescuadrado.body.mensaje).toContain('descuadrado');

    // 3. Comprobante en cuenta no imputable
    const resNoImputable = await request(t.app)
      .post('/api/contabilidad/comprobantes')
      .set(t.como('conta'))
      .send({
        sucursalId: 1,
        fechaContable: '2026-05-10',
        tipo: 'TRASPASO',
        glosa: 'Intento con cuenta de grupo',
        lineas: [
          { cuentaId: cActivoGrupo.id, debe: 1000, haber: 0 },
          { cuentaId: cCapital.id, debe: 0, haber: 1000 },
        ],
      });
    expect(resNoImputable.status).toBe(422);
    expect(resNoImputable.body.mensaje).toContain('no es imputable');
  });

  it('RF-15: genera Libros Oficiales (Diario, Mayor y Balance de Comprobación con exportación XLSX/CSV)', async () => {
    const t = await ambienteContable();
    const cuentas = (await request(t.app).get('/api/contabilidad/cuentas').set(t.como('conta'))).body;
    const cCaja = cuentas.find((c: { codigo: string }) => c.codigo === '1.1.1.01')!;
    const cCapital = cuentas.find((c: { codigo: string }) => c.codigo === '3.1.1.01')!;

    await request(t.app)
      .post('/api/contabilidad/comprobantes')
      .set(t.como('conta'))
      .send({
        sucursalId: 1,
        fechaContable: '2026-01-15',
        tipo: 'INGRESO',
        glosa: 'Aporte de capital',
        lineas: [
          { cuentaId: cCaja.id, debe: 20000, haber: 0 },
          { cuentaId: cCapital.id, debe: 0, haber: 20000 },
        ],
      });

    // 1. Libro Diario
    const diario = await request(t.app).get('/api/contabilidad/libro-diario').set(t.como('conta'));
    expect(diario.status).toBe(200);
    expect(diario.body.length).toBeGreaterThanOrEqual(1);

    // Exportación XLSX/CSV del Libro Diario
    const diarioCsv = await request(t.app).get('/api/contabilidad/libro-diario?formato=xlsx').set(t.como('conta'));
    expect(diarioCsv.status).toBe(200);
    expect(diarioCsv.text).toContain('Libro Diario Oficial');
    expect(diarioCsv.text).toContain('1.1.1.01');

    // 2. Libro Mayor
    const mayor = await request(t.app).get('/api/contabilidad/libro-mayor').set(t.como('conta'));
    expect(mayor.status).toBe(200);
    const mayorCaja = mayor.body.find((m: { codigo: string }) => m.codigo === '1.1.1.01');
    expect(mayorCaja).toMatchObject({ sumaDebe: 20000, sumaHaber: 0, saldoDeudor: 20000 });

    // 3. Balance de Comprobación de Sumas y Saldos (4 columnas cuadradas)
    const bc = await request(t.app).get('/api/contabilidad/balance-comprobacion').set(t.como('conta'));
    expect(bc.status).toBe(200);
    const totalDebe = bc.body.reduce((acc: number, x: { sumaDebe: number }) => acc + x.sumaDebe, 0);
    const totalHaber = bc.body.reduce((acc: number, x: { sumaHaber: number }) => acc + x.sumaHaber, 0);
    const totalSaldoDeudor = bc.body.reduce((acc: number, x: { saldoDeudor: number }) => acc + x.saldoDeudor, 0);
    const totalSaldoAcreedor = bc.body.reduce((acc: number, x: { saldoAcreedor: number }) => acc + x.saldoAcreedor, 0);
    expect(totalDebe).toBe(totalHaber);
    expect(totalSaldoDeudor).toBe(totalSaldoAcreedor);
  });

  it('RF-16: genera Estados Financieros (Balance General cuadrado, Estado de Resultados, Flujo de Caja e Indicadores)', async () => {
    const t = await ambienteContable();
    const cuentas = (await request(t.app).get('/api/contabilidad/cuentas').set(t.como('conta'))).body;
    const cCaja = cuentas.find((c: { codigo: string }) => c.codigo === '1.1.1.01')!;
    const cCapital = cuentas.find((c: { codigo: string }) => c.codigo === '3.1.1.01')!;
    const cVentas = cuentas.find((c: { codigo: string }) => c.codigo === '4.1.1.01')!;
    const cDebito = cuentas.find((c: { codigo: string }) => c.codigo === '2.1.3.01')!;
    const cItGasto = cuentas.find((c: { codigo: string }) => c.codigo === '5.2.1.05')!;
    const cItPasivo = cuentas.find((c: { codigo: string }) => c.codigo === '2.1.3.02')!;

    // Asiento 1: Capital 10.000 Bs
    await request(t.app).post('/api/contabilidad/comprobantes').set(t.como('conta')).send({
      sucursalId: 1, fechaContable: '2026-02-01', tipo: 'INGRESO', glosa: 'Capital',
      lineas: [{ cuentaId: cCaja.id, debe: 10000, haber: 0 }, { cuentaId: cCapital.id, debe: 0, haber: 10000 }],
    });

    // Asiento 2: Venta 1.000 Bs (Caja 1000, IT Gasto 30, Ventas 870, IVA Débito 130, IT Pasivo 30)
    await request(t.app).post('/api/contabilidad/comprobantes').set(t.como('conta')).send({
      sucursalId: 1, fechaContable: '2026-02-10', tipo: 'INGRESO', glosa: 'Venta mostrador',
      lineas: [
        { cuentaId: cCaja.id, debe: 1000, haber: 0 },
        { cuentaId: cItGasto.id, debe: 30, haber: 0 },
        { cuentaId: cVentas.id, debe: 0, haber: 870 },
        { cuentaId: cDebito.id, debe: 0, haber: 130 },
        { cuentaId: cItPasivo.id, debe: 0, haber: 30 },
      ],
    });

    // 1. Estado de Resultados
    const er = await request(t.app).get('/api/contabilidad/estado-resultados').set(t.como('conta'));
    expect(er.status).toBe(200);
    expect(er.body.ingresosOperativos).toBe(870);
    expect(er.body.gastosOperativos).toBe(30);
    expect(er.body.utilidadOperativa).toBe(840);
    expect(er.body.iueEstimado).toBe(210); // 25% de 840
    expect(er.body.utilidadNeta).toBe(630);

    // 2. Balance General (Activo = Pasivo + Patrimonio)
    const bg = await request(t.app).get('/api/contabilidad/balance-general').set(t.como('conta'));
    expect(bg.status).toBe(200);
    expect(bg.body.cuadrado).toBe(true);
    expect(bg.body.diferencia).toBe(0);
    expect(bg.body.totalActivo).toBe(bg.body.totalPasivoYPatrimonio);

    // 3. Flujo de Caja
    const fc = await request(t.app).get('/api/contabilidad/flujo-caja').set(t.como('conta'));
    expect(fc.status).toBe(200);
    expect(fc.body.saldoEfectivo).toBe(11000); // 10.000 + 1.000

    // 4. Indicadores financieros
    const ind = await request(t.app).get('/api/contabilidad/indicadores').set(t.como('conta'));
    expect(ind.status).toBe(200);
    expect(ind.body.liquidezCorriente).toBeGreaterThan(0);
    expect(ind.body.capitalDeTrabajo).toBeGreaterThan(0);
  });

  it('W04 §5: registra presupuestos y calcula ejecución presupuestaria con desviación', async () => {
    const t = await ambienteContable();
    const cuentas = (await request(t.app).get('/api/contabilidad/cuentas').set(t.como('conta'))).body;
    const cVentas = cuentas.find((c: { codigo: string }) => c.codigo === '4.1.1.01')!;

    const postP = await request(t.app)
      .post('/api/contabilidad/presupuesto')
      .set(t.como('conta'))
      .send({
        gestionId: 1,
        cuentaId: cVentas.id,
        periodo: '2026',
        montoPresupuestado: 500000,
      });
    expect(postP.status).toBe(201);

    const ejec = await request(t.app).get('/api/contabilidad/ejecucion?gestionId=1').set(t.como('conta'));
    expect(ejec.status).toBe(200);
    const itemVentas = ejec.body.find((e: { cuentaCodigo: string }) => e.cuentaCodigo === '4.1.1.01');
    expect(itemVentas).toBeDefined();
    expect(itemVentas.presupuestado).toBe(500000);
  });

  it('Observer y Outbox: una venta POS dispara automáticamente el asiento contable Ley 843', async () => {
    const t = await ambienteContable();
    const med = t.med({ nombreComercial: 'Amoxicilina 500mg', precioVentaBase: 100 });
    t.mundo.sembrarLote({
      medicamentoId: med.id, sucursalId: 1, numeroLote: 'AMX-01',
      fechaVencimiento: '2028-01-01', stockActual: 50, costoUnitario: 50,
    });

    // Realizar venta desde el punto de venta
    const resVenta = await request(t.app)
      .post('/api/ventas')
      .set(t.como('cajero'))
      .send({ items: [{ medicamentoId: med.id, cantidad: 2 }] });
    expect(resVenta.status).toBe(201);
    expect(resVenta.body.totalBruto).toBe(200);

    // Verificar que la contabilidad generó automáticamente el asiento de venta
    const comprobantes = await request(t.app).get('/api/contabilidad/comprobantes').set(t.como('conta'));
    expect(comprobantes.status).toBe(200);
    const asientoVenta = comprobantes.body.find((a: { origen: string; referenciaId: string }) => a.origen === 'VENTA' && a.referenciaId === `venta:${resVenta.body.id}`);
    expect(asientoVenta).toBeDefined();
    expect(asientoVenta.totalDebe).toBe(asientoVenta.totalHaber);

    // Verificar renglones del comprobante: Caja 200, IT Gasto 6, Ventas 174, Débito IVA 26, IT Pasivo 6, Costo 100, Inventario 100
    const debitoIva = asientoVenta.detalles.find((d: { cuentaCodigo: string }) => d.cuentaCodigo === '2.1.3.01');
    const caja = asientoVenta.detalles.find((d: { cuentaCodigo: string }) => d.cuentaCodigo === '1.1.1.01');
    expect(debitoIva.haber).toBe(26); // 13% de 200
    expect(caja.debe).toBe(200);

    // Verificar tabla de eventos pendientes (Outbox)
    const eventos = await request(t.app).get('/api/contabilidad/eventos-pendientes').set(t.como('conta'));
    expect(eventos.status).toBe(200);
    const ev = eventos.body.find((e: { tipoEvento: string; origenId: string }) => e.tipoEvento === 'venta.confirmada' && e.origenId === `venta:${resVenta.body.id}`);
    expect(ev).toBeDefined();
    expect(ev.estado).toBe('PROCESADO');
    expect(ev.asientoId).toBe(asientoVenta.id);
  });

  it('RF-17: cierre de gestión contable bloquea registros futuros y rechaza segundo cierre', async () => {
    const t = await ambienteContable();
    const cuentas = (await request(t.app).get('/api/contabilidad/cuentas').set(t.como('conta'))).body;
    const cCaja = cuentas.find((c: { codigo: string }) => c.codigo === '1.1.1.01')!;
    const cCapital = cuentas.find((c: { codigo: string }) => c.codigo === '3.1.1.01')!;

    // Cerrar gestion 1 (2026)
    const cerrar = await request(t.app).post('/api/contabilidad/gestiones/1/cerrar').set(t.como('conta'));
    expect(cerrar.status).toBe(200);
    expect(cerrar.body.estado).toBe('CERRADA');

    // Segundo cierre da 409
    const dupCierre = await request(t.app).post('/api/contabilidad/gestiones/1/cerrar').set(t.como('conta'));
    expect(dupCierre.status).toBe(409);

    // Intentar registrar un comprobante en la gestión cerrada es rechazado con 422
    const intento = await request(t.app)
      .post('/api/contabilidad/comprobantes')
      .set(t.como('conta'))
      .send({
        sucursalId: 1,
        fechaContable: '2026-06-01',
        tipo: 'INGRESO',
        glosa: 'Intento en gestion cerrada',
        lineas: [
          { cuentaId: cCaja.id, debe: 100, haber: 0 },
          { cuentaId: cCapital.id, debe: 0, haber: 100 },
        ],
      });
    expect(intento.status).toBe(422);
    expect(intento.body.mensaje).toContain('cerrada');
  });

  it('Seguridad RBAC: Auxiliar y Encargado de Bodega reciben 403 Forbidden', async () => {
    const t = await ambienteContable();
    const rCajero = await request(t.app).get('/api/contabilidad/cuentas').set(t.como('cajero'));
    expect(rCajero.status).toBe(403);

    const rBodega = await request(t.app).get('/api/contabilidad/libro-diario').set(t.como('bodega'));
    expect(rBodega.status).toBe(403);
  });

  it('Avanzada: consulta movimientos de cuenta y simuladores tributario, equilibrio y dupont', async () => {
    const t = await ambienteContable();
    const cuentas = (await request(t.app).get('/api/contabilidad/cuentas').set(t.como('conta'))).body;
    const cCaja = cuentas.find((c: { codigo: string }) => c.codigo === '1.1.1.01')!;

    // 1. Movimientos drill-down
    const movs = await request(t.app).get(`/api/contabilidad/cuentas/${cCaja.id}/movimientos`).set(t.como('conta'));
    expect(movs.status).toBe(200);
    expect(movs.body).toHaveProperty('cuenta');
    expect(movs.body).toHaveProperty('movimientos');
    expect(movs.body.tipoSaldo).toBe('DEUDOR');

    // 2. Simulación tributaria
    const trib = await request(t.app).get('/api/contabilidad/tributaria/simulacion').set(t.como('conta'));
    expect(trib.status).toBe(200);
    expect(trib.body).toHaveProperty('debitoFiscal');
    expect(trib.body).toHaveProperty('itBruto');
    expect(trib.body).toHaveProperty('iueCompensado');

    // 3. Punto de equilibrio
    const pe = await request(t.app).get('/api/contabilidad/finanzas/punto-equilibrio').set(t.como('conta'));
    expect(pe.status).toBe(200);
    expect(pe.body.puntoEquilibrioUnidades).toBeGreaterThan(0);
    expect(pe.body.lineas.length).toBe(4);

    // 4. DuPont y CCC
    const dup = await request(t.app).get('/api/contabilidad/finanzas/dupont-ccc').set(t.como('conta'));
    expect(dup.status).toBe(200);
    expect(dup.body.dupont).toHaveProperty('roe');
    expect(dup.body.ccc).toHaveProperty('cccDias');
  });

  it('Avanzada: procesa baja por vencimiento emitiendo acta notarial y depreciación mensual', async () => {
    const t = await ambienteContable();

    // 1. Baja por vencimiento con acta notarial
    const baja = await request(t.app)
      .post('/api/contabilidad/bajas-vencimiento')
      .set(t.como('conta'))
      .send({
        sucursalId: 1,
        notarioNombre: 'Dr. Fernando Arze',
        notarioNumero: '12',
        motivo: 'Caducidad certificada por AGEMED',
        lotes: [
          {
            medicamentoId: 1,
            codigoMedicamento: 'MED-001',
            nombreMedicamento: 'Amoxicilina 500mg',
            nroLote: 'L-2024-001',
            fechaVencimiento: '2026-09-30',
            cantidad: 15,
            costoUnitario: 10.0,
          },
        ],
      });
    expect(baja.status).toBe(201);
    expect(baja.body.asiento.origen).toBe('BAJA_INVENTARIO');
    expect(baja.body.acta.nroActa).toContain('ACTA-DEST-2026');
    expect(baja.body.acta.costoTotalPerdidaBs).toBe(150);
    expect(baja.body.acta.hashIntegridadHmac).toHaveLength(64);

    // 2. Depreciación mensual
    const dep = await request(t.app)
      .post('/api/contabilidad/depreciacion-mensual')
      .set(t.como('conta'))
      .send({
        sucursalId: 1,
        periodo: '2026-11',
        valorActivo: 100000,
      });
    expect(dep.status).toBe(201);
    expect(dep.body.cuotaMensualDepreciacion).toBeCloseTo((100000 * 0.25) / 12, 1);
    expect(dep.body.cuentaGasto).toBe('5.2.1.07');
    expect(dep.body.cuentaContraActivo).toBe('1.2.1.02');
  });

  it('HIGH-01: validación en frontera con Zod rechaza query inválida y filtra eventos por estado', async () => {
    const t = await ambienteContable();

    // 1. Parámetro no numérico en sucursalId es rechazado con 400
    const movsInvalido = await request(t.app).get('/api/contabilidad/cuentas/1/movimientos?sucursalId=invalido').set(t.como('conta'));
    expect(movsInvalido.status).toBe(400);

    // 2. Formato no permitido en libro diario es rechazado con 400
    const formatoInvalido = await request(t.app).get('/api/contabilidad/libro-diario?formato=csv_hack').set(t.como('conta'));
    expect(formatoInvalido.status).toBe(400);

    // 3. Monto negativo en simulación tributaria es rechazado con 400
    const montoNegativo = await request(t.app).get('/api/contabilidad/tributaria/simulacion?ventasBrutas=-500').set(t.como('conta'));
    expect(montoNegativo.status).toBe(400);

    // 4. Filtrar eventos pendientes por estado respeta el query param
    const eventos = await request(t.app).get('/api/contabilidad/eventos-pendientes?estado=ERROR').set(t.como('conta'));
    expect(eventos.status).toBe(200);
    expect(Array.isArray(eventos.body)).toBe(true);
    expect(eventos.body.every((e: { estado: string }) => e.estado === 'ERROR')).toBe(true);

    // 5. Simulación con ventas en cero respeta 0 sin descartarlo
    const simCero = await request(t.app).get('/api/contabilidad/tributaria/simulacion?ventasBrutas=0').set(t.como('conta'));
    expect(simCero.status).toBe(200);
    expect(simCero.body.debitoFiscal).toBe(0);
  });
});
