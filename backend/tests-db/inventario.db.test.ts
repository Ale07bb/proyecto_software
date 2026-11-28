import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/database/prisma.js';
import { crearBitacoraRepository } from '../src/repositories/bitacora.repository.js';
import { BitacoraService } from '../src/services/bitacora.service.js';
import type { Contexto } from '../src/shared/contexto.js';
import { aFechaIso, fechaLocal, sumarMeses } from '../src/shared/fechas.js';
import { crearServiciosNegocio } from './servicios-negocio.js';

const ahora = () => new Date();
const bitacora = new BitacoraService(crearBitacoraRepository(prisma));
const s = crearServiciosNegocio(bitacora, ahora);
const HOY = fechaLocal(ahora());
const en = (dias: number) => aFechaIso(new Date(new Date(`${HOY}T00:00:00Z`).getTime() + dias * 86_400_000));
const diaAnterior = (fecha: string) => aFechaIso(new Date(new Date(`${fecha}T00:00:00Z`).getTime() - 86_400_000));
const sufijo = Date.now();

let origen = 0;
let destino = 0;
const admin = (): Contexto => ({ usuarioId: null, ip: '127.0.0.1', rol: 'ADMINISTRADOR', sucursalId: origen });

/** Crea un medicamento propio de esta corrida (los datos de prueba no se pueden borrar: el kardex es inmutable). */
const nuevoMedicamento = (nombre: string, extra = {}) =>
  s.medicamento.crear(
    {
      codigoBarras: `T${sufijo}${nombre.length}${Math.floor(Math.random() * 1e6)}`.slice(0, 20), nombreComercial: `ZZ-TEST ${nombre}`, principioActivo: 'prueba',
      concentracion: '1 mg', formaFarmaceutica: 'Tableta', precioVentaBase: 3, stockMinimo: 0, puntoReorden: 0, ...extra,
    },
    admin(),
  );

const recibir = (medicamentoId: number, numeroLote: string, vence: string, cantidad: number) =>
  s.inventario.recibirLote({ medicamentoId, sucursalId: origen, numeroLote, fechaFabricacion: '2026-01-01', fechaVencimiento: vence, cantidad, costoUnitario: 4 }, admin());

beforeAll(async () => {
  const sucursales = await prisma.sucursal.findMany({ orderBy: { id: 'asc' }, take: 2 });
  origen = sucursales[0]!.id;
  destino = sucursales[1]!.id;
});
afterAll(() => prisma.$disconnect());

describe('Inventario contra PostgreSQL real (lote A3)', () => {
  it('la base protege el stock: no admite negativos, ni fechas incoherentes, y el kardex es inmutable', async () => {
    const m = await nuevoMedicamento('proteccion');
    const lote = await recibir(m.id, 'P-1', sumarMeses(HOY, 12), 10);
    await expect(prisma.loteMedicamento.update({ where: { id: lote.id }, data: { stockActual: -1 } })).rejects.toThrow(/LOTE_stock_no_negativo/);
    await expect(prisma.$executeRawUnsafe(`UPDATE "MOVIMIENTO_INVENTARIO" SET cantidad = 99`)).rejects.toThrow(/inmutable/);
    await expect(prisma.$executeRawUnsafe(`DELETE FROM "MOVIMIENTO_INVENTARIO"`)).rejects.toThrow(/inmutable/);
    await expect(prisma.$executeRawUnsafe(`TRUNCATE "MOVIMIENTO_INVENTARIO"`)).rejects.toThrow(/inmutable/);
    const { movimientos } = await s.inventario.kardex(lote.id, admin());
    expect(movimientos).toMatchObject([{ tipo: 'RECEPCION', cantidad: 10, stockResultante: 10 }]);
  });

  it('rechaza lotes con menos de 6 meses y acepta el limite exacto', async () => {
    const m = await nuevoMedicamento('vida-util');
    await expect(recibir(m.id, 'CORTO', diaAnterior(sumarMeses(HOY, 6)), 5)).rejects.toMatchObject({ codigo: 'LOTE_VIDA_UTIL_INSUFICIENTE' });
    const justo = await recibir(m.id, 'JUSTO', sumarMeses(HOY, 6), 5);
    expect(justo).toMatchObject({ stockActual: 5, semaforo: 'VERDE' });
  });

  it('flujo de transferencia con FEFO real: sale el lote que vence primero y llega al destino con su kardex', async () => {
    const m = await nuevoMedicamento('transferencia');
    await recibir(m.id, 'TARDE', sumarMeses(HOY, 24), 100);
    await recibir(m.id, 'TEMPRANO', sumarMeses(HOY, 8), 30);
    const sol = await s.transferencia.solicitar({ origenId: origen, destinoId: destino, items: [{ medicamentoId: m.id, cantidad: 50 }] }, { ...admin(), sucursalId: destino });
    await s.transferencia.aprobar(sol.id, admin());
    const desp = await s.transferencia.despachar(sol.id, admin());
    expect(desp.lotes.map((l) => [l.numeroLote, l.cantidad]).sort()).toEqual([['TARDE', 20], ['TEMPRANO', 30]]);
    const guia = await s.transferencia.guia(sol.id, admin());
    expect(guia.firmaValida).toBe(true);
    // Si alguien altera la guia en la base, la firma deja de coincidir.
    await prisma.transferenciaLote.updateMany({ where: { transferenciaId: sol.id, numeroLote: 'TARDE' }, data: { cantidad: 999 } });
    expect((await s.transferencia.guia(sol.id, admin())).firmaValida).toBe(false);
    await prisma.transferenciaLote.updateMany({ where: { transferenciaId: sol.id, numeroLote: 'TARDE' }, data: { cantidad: 20 } });

    await s.transferencia.recibir(sol.id, { ...admin(), sucursalId: destino });
    const enDestino = await s.inventario.listarLotes({ sucursalId: destino, medicamentoId: m.id }, admin());
    expect(enDestino.map((l) => [l.numeroLote, l.stockActual])).toEqual([['TEMPRANO', 30], ['TARDE', 20]]);
    const salida = await prisma.movimientoInventario.count({ where: { tipo: 'TRANSFERENCIA_SALIDA', referencia: desp.guiaRemision } });
    const entrada = await prisma.movimientoInventario.count({ where: { tipo: 'TRANSFERENCIA_ENTRADA', referencia: desp.guiaRemision } });
    expect([salida, entrada]).toEqual([2, 2]);
  });

  it('concurrencia: dos despachos simultaneos del mismo stock, solo uno pasa y nunca queda stock negativo', async () => {
    const m = await nuevoMedicamento('concurrencia');
    await recibir(m.id, 'UNICO', sumarMeses(HOY, 12), 10);
    const pedir = async () => {
      const t = await s.transferencia.solicitar({ origenId: origen, destinoId: destino, items: [{ medicamentoId: m.id, cantidad: 10 }] }, { ...admin(), sucursalId: destino });
      await s.transferencia.aprobar(t.id, admin());
      return t.id;
    };
    const [a, b] = [await pedir(), await pedir()];
    const resultados = await Promise.allSettled([s.transferencia.despachar(a, admin()), s.transferencia.despachar(b, admin())]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rechazado = resultados.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(['CONFLICTO', 'STOCK_INSUFICIENTE']).toContain(rechazado.reason.codigo);
    const [lote] = await s.inventario.listarLotes({ sucursalId: origen, medicamentoId: m.id }, admin());
    expect(lote!.stockActual).toBe(0);
  });

  it('alertas: vencidos a cuarentena, sin duplicados (indice unico parcial) y se resuelven al reponer stock', async () => {
    const m = await nuevoMedicamento('alertas', { stockMinimo: 50, puntoReorden: 80 });
    // Un lote vencido solo puede entrar por una carga historica: se inserta directo, como si ya existiera.
    const vencido = await prisma.loteMedicamento.create({
      data: { medicamentoId: m.id, sucursalId: origen, numeroLote: 'VENCIDO', fechaFabricacion: new Date('2024-01-01'), fechaVencimiento: new Date(`${en(-5)}T00:00:00Z`), stockActual: 7, costoUnitario: 2 },
    });
    await recibir(m.id, 'POCO', sumarMeses(HOY, 12), 20);
    const propias = (ids: number[]) => prisma.alerta.findMany({ where: { medicamentoId: { in: ids }, estado: { in: ['ABIERTA', 'ATENDIDA'] } } });

    const primera = await s.alerta.generar(null);
    expect(primera.bloqueados).toBeGreaterThanOrEqual(1);
    expect((await prisma.loteMedicamento.findUniqueOrThrow({ where: { id: vencido.id } })).estado).toBe('CUARENTENA_BAJA');
    const tipos = (await propias([m.id])).map((a) => `${a.tipo}:${a.nivel}`).sort();
    expect(tipos).toEqual(['LOTE_VENCIDO:ROJO', 'STOCK_BAJO:ROJO']);

    expect((await s.alerta.generar(null)).creadas).toBe(0); // idempotente
    expect(await propias([m.id])).toHaveLength(2);

    await recibir(m.id, 'REPOSICION', sumarMeses(HOY, 12), 500);
    await s.alerta.generar(null);
    expect((await propias([m.id])).map((a) => a.tipo)).toEqual(['LOTE_VENCIDO']); // la de stock se resolvio
    expect(await prisma.bitacoraAuditoria.count({ where: { accion: 'LOTE_BLOQUEADO', entidadId: String(vencido.id) } })).toBe(1);
  });

  it('la baja logica se rechaza con existencias y se acepta sin ellas', async () => {
    const m = await nuevoMedicamento('baja');
    await recibir(m.id, 'B-1', sumarMeses(HOY, 12), 3);
    await expect(s.medicamento.darDeBaja(m.id, admin())).rejects.toMatchObject({ status: 409 });
    const sinStock = await nuevoMedicamento('baja-sin-stock');
    await s.medicamento.darDeBaja(sinStock.id, admin());
    expect((await s.medicamento.obtener(sinStock.id)).estado).toBe('INACTIVO');
  });
});
