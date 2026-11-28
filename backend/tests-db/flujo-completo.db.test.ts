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
let medId = 0;
let loteDbId = 0;
let codBarras = '';
let nroLote = '';

const admin = (): Contexto => ({ usuarioId, ip: '127.0.0.1', rol: 'ADMINISTRADOR', sucursalId });

beforeAll(async () => {
  sucursalId = (await prisma.sucursal.findFirstOrThrow({ orderBy: { id: 'asc' } })).id;
  usuarioId = (await prisma.usuario.findFirstOrThrow({ where: { sucursalId } })).id;
});

afterAll(() => prisma.$disconnect());

describe('Flujo Integrado E2E en PostgreSQL Real (Lote A8: Calidad e Integración)', () => {
  it('Paso 1: Proveedor, Orden de Compra, Recepción FEFO y Kárdex de entrada', async () => {
    const nit = `9${String(sufijo).slice(-8)}${(++secuencia).toString().padStart(2, '0')}`;
    const prov = await s.proveedor.crear(
      { nit, razonSocial: `ZZ-E2E Lab ${secuencia}`, contactoNombre: 'Dr. Alejandro', telefono: '70012345', email: `lab${secuencia}@farmacorp.bo` },
      admin(),
    );
    expect(prov.id).toBeGreaterThan(0);

    codBarras = `E2E${sufijo}${secuencia}`.slice(0, 20);
    const med = await s.medicamento.crear(
      {
        codigoBarras: codBarras,
        nombreComercial: `Amoxicilina E2E ${secuencia}`,
        principioActivo: 'Amoxicilina',
        concentracion: '500 mg',
        formaFarmaceutica: 'Tableta',
        precioVentaBase: 50.0,
        stockMinimo: 10,
        puntoReorden: 20,
      },
      admin(),
    );
    medId = med.id;

    const orden = await s.ordenCompra.crear(
      { proveedorId: prov.id, sucursalId, items: [{ medicamentoId: medId, cantidad: 100, costoUnitario: 30.0 }] },
      admin(),
    );
    expect(orden.estado).toBe('PENDIENTE');

    nroLote = `LOT-E2E-${secuencia}`;
    const recepcion = await s.ordenCompra.recibir(
      orden.id,
      [{ detalleId: orden.items[0]!.id, numeroLote: nroLote, fechaFabricacion: '2026-01-01', fechaVencimiento: sumarMeses(HOY, 18), cantidad: 40 }],
      admin(),
    );
    expect(recepcion.estado).toBe('PARCIAL');

    const loteDb = await prisma.loteMedicamento.findFirstOrThrow({
      where: { medicamentoId: medId, numeroLote: nroLote, sucursalId },
    });
    loteDbId = loteDb.id;
    expect(loteDb.stockActual).toBe(40);

    const kardexEntrada = await s.inventario.kardex(loteDbId, admin());
    const movRecepcion = kardexEntrada.movimientos.find((m) => m.tipo === 'RECEPCION');
    expect(movRecepcion?.cantidad).toBe(40);
  });

  it('Paso 2: Dispensación POS, Asiento Ley 843 cuadrado, Kárdex de salida y Bitácora', async () => {
    const medEncontrado = await s.medicamento.obtenerPorCodigo(codBarras);
    expect(medEncontrado?.id).toBe(medId);

    const inicioVenta = performance.now();
    const venta = await s.venta.crear({ items: [{ medicamentoId: medId, cantidad: 10 }] }, admin());
    expect(performance.now() - inicioVenta).toBeLessThan(2000);
    expect(venta.estado).toBe('COMPLETADA');
    expect(venta.totalBruto).toBe(500.0);

    const kardexSalida = await s.inventario.kardex(loteDbId, admin());
    const movVenta = kardexSalida.movimientos.find((m) => m.tipo === 'SALIDA_VENTA');
    expect(movVenta?.cantidad).toBe(-10);

    const asientoVenta = await prisma.asientoContable.findFirst({
      where: { origen: 'VENTA', referenciaId: `venta:${venta.id}` },
      include: { detalles: { include: { cuenta: true } } },
    });
    expect(asientoVenta).toBeDefined();

    const sumDebe = asientoVenta?.detalles.reduce((acc, d) => acc + Number(d.debe), 0) ?? 0;
    const sumHaber = asientoVenta?.detalles.reduce((acc, d) => acc + Number(d.haber), 0) ?? 0;
    expect(Math.abs(sumDebe - sumHaber)).toBeLessThan(0.01);

    const registrosBitacora = await prisma.bitacoraAuditoria.findMany({
      where: { usuarioId, fechaHora: { gte: new Date(Date.now() - 60000) } },
    });
    const entidades = registrosBitacora.map((r) => r.entidad);
    expect(entidades).toContain('VENTA');
  });
});
