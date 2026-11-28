import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/database/prisma.js';
import { crearBitacoraRepository } from '../src/repositories/bitacora.repository.js';
import { BitacoraService } from '../src/services/bitacora.service.js';
import type { Contexto } from '../src/shared/contexto.js';
import type { VentaEvento } from '../src/shared/eventos.js';
import { fechaLocal, sumarMeses } from '../src/shared/fechas.js';
import { crearServiciosNegocio } from './servicios-negocio.js';

const ahora = () => new Date();
const bitacora = new BitacoraService(crearBitacoraRepository(prisma));
const s = crearServiciosNegocio(bitacora, ahora);
const HOY = fechaLocal(ahora());
const VENCE = sumarMeses(HOY, 18);
const sufijo = Date.now();
let secuencia = 0;

let sucursalId = 0;
let usuarioId = 0;
const cajero = (): Contexto => ({ usuarioId, ip: '127.0.0.1', rol: 'ADMINISTRADOR', sucursalId });

/** Datos propios de esta corrida: el kardex es inmutable, asi que no se pueden limpiar. */
const nuevoMedicamento = (precio = 10) =>
  s.medicamento.crear(
    { codigoBarras: `V${sufijo}${++secuencia}`.slice(0, 20), nombreComercial: `ZZ-TEST Venta ${secuencia}`, principioActivo: 'prueba', concentracion: '1 mg', formaFarmaceutica: 'Tableta', precioVentaBase: precio, stockMinimo: 0, puntoReorden: 0 },
    cajero(),
  );
const recibir = (medicamentoId: number, numeroLote: string, vence: string, cantidad: number) =>
  s.inventario.recibirLote({ medicamentoId, sucursalId, numeroLote, fechaFabricacion: '2026-01-01', fechaVencimiento: vence, cantidad, costoUnitario: 4 }, cajero());
const stockDe = async (medicamentoId: number) => (await prisma.loteMedicamento.aggregate({ where: { medicamentoId, sucursalId }, _sum: { stockActual: true } }))._sum.stockActual ?? 0;

beforeAll(async () => {
  sucursalId = (await prisma.sucursal.findFirstOrThrow({ orderBy: { id: 'asc' } })).id;
  usuarioId = (await prisma.usuario.findFirstOrThrow({ where: { sucursalId } })).id;
});
afterAll(() => prisma.$disconnect());

describe('Ventas contra PostgreSQL real (lote A5)', () => {
  it('una venta descuenta del lote FEFO, tarda menos de 2 s y la anulacion lo repone con su kardex', async () => {
    const eventos: VentaEvento[] = [];
    s.eventos.suscribir('venta.confirmada', (e) => void eventos.push(e));
    const m = await nuevoMedicamento(10);
    await recibir(m.id, 'TARDE', sumarMeses(HOY, 24), 50);
    await recibir(m.id, 'TEMPRANO', sumarMeses(HOY, 8), 4);

    const inicio = performance.now();
    const venta = await s.venta.crear({ items: [{ medicamentoId: m.id, cantidad: 6 }] }, cajero());
    expect(performance.now() - inicio).toBeLessThan(2000);
    expect(venta).toMatchObject({ estado: 'COMPLETADA', totalBruto: 60, iva: 7.8, it: 1.8, totalNeto: 52.2 });
    expect(venta.nroFactura).toMatch(/^F-\d{4}-\d{6}$/);
    expect(venta.lineas.map((l) => [l.numeroLote, l.cantidad]).sort()).toEqual([['TARDE', 2], ['TEMPRANO', 4]]);
    expect(await stockDe(m.id)).toBe(48);
    expect(eventos.find((e) => e.ventaId === venta.id)?.costoVentas).toBe(24);

    const anulada = await s.venta.anular(venta.id, 'Prueba de anulacion', cajero());
    expect(anulada).toMatchObject({ estado: 'ANULADA', motivoAnulacion: 'Prueba de anulacion' });
    expect(await stockDe(m.id)).toBe(54);
    const lote = await prisma.loteMedicamento.findFirstOrThrow({ where: { medicamentoId: m.id, numeroLote: 'TEMPRANO' } });
    const { movimientos } = await s.inventario.kardex(lote.id, cajero());
    expect(movimientos.map((x) => [x.tipo, x.cantidad, x.stockResultante, x.referencia])).toEqual([
      ['RECEPCION', 4, 4, null], ['SALIDA_VENTA', -4, 0, venta.nroFactura], ['ANULACION_VENTA', 4, 4, venta.nroFactura],
    ]);
    await expect(s.venta.anular(venta.id, 'otra vez', cajero())).rejects.toMatchObject({ status: 409 });
  });

  it('dos ventas simultaneas del ultimo stock: solo una pasa y el stock nunca queda negativo', async () => {
    const m = await nuevoMedicamento();
    await recibir(m.id, 'ULTIMO', VENCE, 5);
    const resultados = await Promise.allSettled([
      s.venta.crear({ items: [{ medicamentoId: m.id, cantidad: 5 }] }, cajero()),
      s.venta.crear({ items: [{ medicamentoId: m.id, cantidad: 5 }] }, cajero()),
    ]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect((resultados.find((r) => r.status === 'rejected') as PromiseRejectedResult).reason).toMatchObject({ status: 409, codigo: 'STOCK_INSUFICIENTE' });
    expect(await stockDe(m.id)).toBe(0);
    expect(await prisma.venta.count({ where: { detalles: { some: { lote: { medicamentoId: m.id } } } } })).toBe(1); // la venta perdedora no dejo ni cabecera
  });

  it('la venta es atomica: si falla el segundo producto no queda descontado el primero', async () => {
    const a = await nuevoMedicamento();
    const b = await nuevoMedicamento();
    await recibir(a.id, 'ATOM', VENCE, 10);
    await expect(s.venta.crear({ items: [{ medicamentoId: a.id, cantidad: 3 }, { medicamentoId: b.id, cantidad: 1 }] }, cajero())).rejects.toMatchObject({ codigo: 'STOCK_INSUFICIENTE' });
    expect(await stockDe(a.id)).toBe(10);
  });

  it('la base protege las reglas: cantidad positiva, estados validos y anulacion siempre con motivo', async () => {
    const m = await nuevoMedicamento();
    await recibir(m.id, 'CHK', VENCE, 5);
    const venta = await s.venta.crear({ items: [{ medicamentoId: m.id, cantidad: 1 }] }, cajero());
    await expect(prisma.detalleVenta.update({ where: { id: venta.lineas[0]!.id }, data: { cantidad: 0 } })).rejects.toThrow(/DV_cantidad_positiva/);
    await expect(prisma.venta.update({ where: { id: venta.id }, data: { estado: 'BORRADA' } })).rejects.toThrow(/VENTA_(estado_valido|anulacion_completa)/);
    await expect(prisma.venta.update({ where: { id: venta.id }, data: { estado: 'ANULADA' } })).rejects.toThrow(/VENTA_anulacion_completa/);
  });

  it('una unidad vendida de un lote que luego se vence vuelve a ese mismo lote al anular', async () => {
    const m = await nuevoMedicamento();
    const lote = await recibir(m.id, 'CUARENT', VENCE, 5);
    const venta = await s.venta.crear({ items: [{ medicamentoId: m.id, cantidad: 2 }] }, cajero());
    await prisma.loteMedicamento.update({ where: { id: lote.id }, data: { estado: 'CUARENTENA_BAJA' } });
    await s.venta.anular(venta.id, 'Devolucion del cliente', cajero());
    expect((await prisma.loteMedicamento.findUniqueOrThrow({ where: { id: lote.id } })).stockActual).toBe(5);
  });
});
