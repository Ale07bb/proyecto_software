import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/database/prisma.js';
import { crearBitacoraRepository } from '../src/repositories/bitacora.repository.js';
import { BitacoraService } from '../src/services/bitacora.service.js';
import type { Contexto } from '../src/shared/contexto.js';
import { fechaLocal, sumarMeses } from '../src/shared/fechas.js';
import { crearServiciosNegocio } from './servicios-negocio.js';

const ahora = () => new Date();
const bitacora = new BitacoraService(crearBitacoraRepository(prisma));
const s = crearServiciosNegocio(bitacora, ahora);
const HOY = fechaLocal(ahora());
const sufijo = Date.now();
let secuencia = 0;

let sucursalId = 0;
let usuarioId = 0;
const admin = (): Contexto => ({ usuarioId, ip: '127.0.0.1', rol: 'ADMINISTRADOR', sucursalId });

const nuevoMedicamento = (precio = 10) =>
  s.medicamento.crear(
    {
      codigoBarras: `C${sufijo}${++secuencia}`.slice(0, 20),
      nombreComercial: `ZZ-TEST Conta ${secuencia}`,
      principioActivo: 'prueba',
      concentracion: '100 mg',
      formaFarmaceutica: 'Tableta',
      precioVentaBase: precio,
      stockMinimo: 0,
      puntoReorden: 0,
    },
    admin(),
  );

const recibir = (medicamentoId: number, numeroLote: string, vence: string, cantidad: number) =>
  s.inventario.recibirLote({ medicamentoId, sucursalId, numeroLote, fechaFabricacion: '2026-01-01', fechaVencimiento: vence, cantidad, costoUnitario: 5 }, admin());

beforeAll(async () => {
  sucursalId = (await prisma.sucursal.findFirstOrThrow({ orderBy: { id: 'asc' } })).id;
  usuarioId = (await prisma.usuario.findFirstOrThrow({ where: { sucursalId } })).id;
});

afterAll(() => prisma.$disconnect());

describe('Contabilidad contra PostgreSQL real (lote A6, CP-06)', () => {
  it('CP-06: una venta real POS genera automáticamente el asiento contable Ley 843 cuadrado con partida doble', async () => {
    const med = await nuevoMedicamento(20);
    await recibir(med.id, 'LOTE-A6-1', sumarMeses(HOY, 12), 20);

    const venta = await s.venta.crear({ items: [{ medicamentoId: med.id, cantidad: 4 }] }, admin());
    expect(venta.totalBruto).toBe(80);

    // Esperar y buscar el comprobante en PostgreSQL real
    const asiento = await prisma.asientoContable.findFirst({
      where: { origen: 'VENTA', referenciaId: `venta:${venta.id}` },
      include: {
        detalles: {
          include: { cuenta: true },
          orderBy: { id: 'asc' },
        },
      },
    });

    expect(asiento).toBeDefined();
    expect(Number(asiento!.totalDebe)).toBe(Number(asiento!.totalHaber));
    expect(asiento!.nroComprobante).toMatch(/^CI-2026-\d{6}$/);

    const lineas = asiento!.detalles;
    const caja = lineas.find((l) => l.cuenta.codigo === '1.1.1.01');
    const itGasto = lineas.find((l) => l.cuenta.codigo === '5.2.1.05');
    const ventas = lineas.find((l) => l.cuenta.codigo === '4.1.1.01');
    const debitoIva = lineas.find((l) => l.cuenta.codigo === '2.1.3.01');
    const itPasivo = lineas.find((l) => l.cuenta.codigo === '2.1.3.02');
    const costo = lineas.find((l) => l.cuenta.codigo === '5.1.1.01');
    const inventario = lineas.find((l) => l.cuenta.codigo === '1.1.4.01');

    expect(Number(caja?.debe)).toBe(80);
    expect(Number(itGasto?.debe)).toBe(2.4); // 3% de 80
    expect(Number(ventas?.haber)).toBe(69.6); // 87% de 80
    expect(Number(debitoIva?.haber)).toBe(10.4); // 13% de 80
    expect(Number(itPasivo?.haber)).toBe(2.4); // 3% de 80
    expect(Number(costo?.debe)).toBe(20); // 4 unidades x 5 Bs
    expect(Number(inventario?.haber)).toBe(20);

    // Verificar Outbox registrado y procesado
    const ev = await prisma.eventoContablePendiente.findFirst({
      where: { tipoEvento: 'venta.confirmada', origenId: `venta:${venta.id}` },
    });
    expect(ev).toBeDefined();
    expect(ev!.estado).toBe('PROCESADO');
    expect(ev!.asientoId).toBe(asiento!.id);
  });

  it('Anulación real de venta genera asiento inverso que revierte la partida doble', async () => {
    const med = await nuevoMedicamento(30);
    await recibir(med.id, 'LOTE-A6-ANULAR', sumarMeses(HOY, 12), 10);

    const venta = await s.venta.crear({ items: [{ medicamentoId: med.id, cantidad: 2 }] }, admin());
    await s.venta.anular(venta.id, 'Cliente desistio', admin());

    const asientoInv = await prisma.asientoContable.findFirst({
      where: { origen: 'ANULACION_VENTA', referenciaId: `venta:${venta.id}` },
      include: { detalles: { include: { cuenta: true } } },
    });

    expect(asientoInv).toBeDefined();
    expect(Number(asientoInv!.totalDebe)).toBe(Number(asientoInv!.totalHaber));
    expect(asientoInv!.tipo).toBe('EGRESO');

    const caja = asientoInv!.detalles.find((l) => l.cuenta.codigo === '1.1.1.01');
    const ventas = asientoInv!.detalles.find((l) => l.cuenta.codigo === '4.1.1.01');
    expect(Number(caja?.haber)).toBe(60); // devolucion de caja
    expect(Number(ventas?.debe)).toBe(52.2); // devolucion de venta (87%)
  });

  it('CHECK constraints de PostgreSQL rechazan descuadre a nivel de base de datos', async () => {
    // 1. Descuadre en ASIENTO_CONTABLE (Debe != Haber)
    await expect(
      prisma.$executeRawUnsafe(`
        INSERT INTO "ASIENTO_CONTABLE" ("id_sucursal", "nro_comprobante", "fecha_contable", "tipo_asiento", "glosa_explicativa", "total_debe", "total_haber")
        VALUES (${sucursalId}, 'CHECK-DESCUADRADO-${sufijo}', '2026-05-01', 'INGRESO', 'Prueba descuadre', 100.00, 90.00)
      `),
    ).rejects.toThrow();

    // 2. Nivel inválido en CUENTA_CONTABLE (nivel 8 fuera de 1..5)
    await expect(
      prisma.$executeRawUnsafe(`
        INSERT INTO "CUENTA_CONTABLE" ("codigo", "nombre", "nivel", "tipo", "acepta_movimiento")
        VALUES ('CHECK.NIVEL.${sufijo}', 'Cuenta Rota', 8, 'ACTIVO', false)
      `),
    ).rejects.toThrow();
  });

  it('Concurrencia contable: múltiples ventas simultáneas generan sus asientos sin pérdida ni colisión', async () => {
    const med = await nuevoMedicamento(10);
    await recibir(med.id, 'LOTE-PARALELO', sumarMeses(HOY, 15), 100);

    const ventas = await Promise.all([
      s.venta.crear({ items: [{ medicamentoId: med.id, cantidad: 1 }] }, admin()),
      s.venta.crear({ items: [{ medicamentoId: med.id, cantidad: 1 }] }, admin()),
      s.venta.crear({ items: [{ medicamentoId: med.id, cantidad: 1 }] }, admin()),
    ]);

    expect(ventas.length).toBe(3);
    for (const v of ventas) {
      const a = await prisma.asientoContable.findFirst({
        where: { origen: 'VENTA', referenciaId: `venta:${v.id}` },
      });
      expect(a).toBeDefined();
      expect(Number(a!.totalDebe)).toBe(Number(a!.totalHaber));
    }
  });

  it('Cierre de gestión contable bloquea nuevos comprobantes', async () => {
    const maxGestion = await prisma.gestionContable.findFirst({ orderBy: { anio: 'desc' } });
    const anioTest = Math.max(2050, (maxGestion?.anio ?? 2050) + 1);
    const gestionTest = await s.contabilidad.crearGestion({
      anio: anioTest,
      fechaInicio: `${anioTest}-01-01`,
      fechaFin: `${anioTest}-12-31`,
    }, usuarioId);

    const cerrada = await s.contabilidad.cerrarGestion(gestionTest.id, usuarioId);
    expect(cerrada.estado).toBe('CERRADA');

    const cuentaCaja = await prisma.cuentaContable.findUniqueOrThrow({ where: { codigo: '1.1.1.01' } });
    const cuentaCap = await prisma.cuentaContable.findUniqueOrThrow({ where: { codigo: '3.1.1.01' } });

    await expect(
      s.contabilidad.crearComprobante({
        sucursalId,
        fechaContable: `${anioTest}-06-15`,
        tipo: 'INGRESO',
        glosa: 'Intento en anio cerrado',
        lineas: [
          { cuentaId: cuentaCaja.id, debe: 100, haber: 0 },
          { cuentaId: cuentaCap.id, debe: 0, haber: 100 },
        ],
      }, usuarioId),
    ).rejects.toThrow('cerrada');
  });
});
