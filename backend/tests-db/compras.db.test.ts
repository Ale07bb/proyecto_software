import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/database/prisma.js';
import { crearOrdenCompraRepository } from '../src/repositories/ordenCompra.repository.js';
import { crearBitacoraRepository } from '../src/repositories/bitacora.repository.js';
import { BitacoraService } from '../src/services/bitacora.service.js';
import type { Contexto } from '../src/shared/contexto.js';
import type { CompraRecibida } from '../src/shared/eventos.js';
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
const admin = (): Contexto => ({ usuarioId: null, ip: '127.0.0.1', rol: 'ADMINISTRADOR', sucursalId });

/** Datos propios de esta corrida: el kardex y la bitacora son inmutables, asi que las pruebas no pueden limpiar lo que crean. */
const nuevoProveedor = () =>
  s.proveedor.crear(
    { nit: `9${String(sufijo).slice(-8)}${(++secuencia).toString().padStart(2, '0')}`, razonSocial: `ZZ-TEST Proveedor ${secuencia}`, contactoNombre: 'Prueba', telefono: '70000000', email: 'prueba@proveedor.test' },
    admin(),
  );
const nuevoMedicamento = (extra = {}) =>
  s.medicamento.crear(
    {
      codigoBarras: `C${sufijo}${++secuencia}`.slice(0, 20), nombreComercial: `ZZ-TEST Compra ${sufijo}-${secuencia}`, principioActivo: 'prueba',
      concentracion: '1 mg', formaFarmaceutica: 'Tableta', precioVentaBase: 10, stockMinimo: 0, puntoReorden: 0, ...extra,
    },
    admin(),
  );
const orden = async (items: { medicamentoId: number; cantidad: number; costoUnitario: number }[]) =>
  s.ordenCompra.crear({ proveedorId: (await nuevoProveedor()).id, sucursalId, items }, admin());
const linea = (detalleId: number, numeroLote: string, cantidad: number) => ({ detalleId, numeroLote, fechaFabricacion: '2026-01-01', fechaVencimiento: VENCE, cantidad });
const stockDe = async (medicamentoId: number) => (await prisma.loteMedicamento.aggregate({ where: { medicamentoId, sucursalId }, _sum: { stockActual: true } }))._sum.stockActual ?? 0;

beforeAll(async () => {
  sucursalId = (await prisma.sucursal.findFirstOrThrow({ orderBy: { id: 'asc' } })).id;
});
afterAll(() => prisma.$disconnect());

describe('Compras contra PostgreSQL real (lote A4)', () => {
  it('una orden recibida en dos entregas aumenta el stock del lote correcto, deja kardex con el numero de orden y emite el evento', async () => {
    const recibidas: CompraRecibida[] = [];
    s.eventos.suscribir('compra.recibida', (e) => void recibidas.push(e));
    const m = await nuevoMedicamento();
    const o = await orden([{ medicamentoId: m.id, cantidad: 100, costoUnitario: 6 }]);
    const detalle = o.items[0]!.id;

    expect(await s.ordenCompra.recibir(o.id, [linea(detalle, 'OC-A', 60)], admin())).toMatchObject({ estado: 'PARCIAL' });
    const final = await s.ordenCompra.recibir(o.id, [linea(detalle, 'OC-A', 40)], admin());
    expect(final).toMatchObject({ estado: 'RECIBIDA', items: [{ cantidadRecibida: 100, pendiente: 0, margen: 0.6667 }] });
    expect(final.fechaCierre).not.toBeNull();

    const lote = await prisma.loteMedicamento.findFirstOrThrow({ where: { medicamentoId: m.id, sucursalId, numeroLote: 'OC-A' } });
    expect(lote.stockActual).toBe(100);
    const { movimientos } = await s.inventario.kardex(lote.id, admin());
    expect(movimientos.map((x) => [x.tipo, x.cantidad, x.stockResultante, x.referencia])).toEqual([
      ['RECEPCION', 60, 60, o.numero],
      ['RECEPCION', 40, 100, o.numero],
    ]);
    expect(recibidas.filter((e) => e.ordenId === o.id).map((e) => e.total)).toEqual([360, 240]);
  });

  it('dos recepciones simultaneas de lo mismo: solo una entra y el stock no se duplica', async () => {
    const m = await nuevoMedicamento();
    const o = await orden([{ medicamentoId: m.id, cantidad: 10, costoUnitario: 3 }]);
    const detalle = o.items[0]!.id;
    const resultados = await Promise.allSettled([
      s.ordenCompra.recibir(o.id, [linea(detalle, 'CARRERA-1', 10)], admin()),
      s.ordenCompra.recibir(o.id, [linea(detalle, 'CARRERA-2', 10)], admin()),
    ]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rechazo = resultados.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(rechazo.reason).toMatchObject({ status: 409 });
    expect(await stockDe(m.id)).toBe(10);
    expect(await prisma.loteMedicamento.count({ where: { medicamentoId: m.id } })).toBe(1); // el lote de la recepcion perdedora se deshizo
  });

  it('la recepcion es atomica: si una linea falla no queda ni el lote de la linea anterior', async () => {
    const m = await nuevoMedicamento();
    const o = await orden([{ medicamentoId: m.id, cantidad: 10, costoUnitario: 3 }]);
    const ajena = await orden([{ medicamentoId: m.id, cantidad: 10, costoUnitario: 3 }]);
    const ingreso = (numeroLote: string) => ({
      medicamentoId: m.id, sucursalId, numeroLote, fechaFabricacion: '2026-01-01', fechaVencimiento: VENCE, cantidad: 5, costoUnitario: 3, usuarioId: null, tipo: 'RECEPCION',
    });
    const repo = crearOrdenCompraRepository(prisma);
    await expect(repo.recibir(o.id, { fecha: ahora(), lineas: [{ detalleId: o.items[0]!.id, ingreso: ingreso('ATOM-1') }, { detalleId: ajena.items[0]!.id, ingreso: ingreso('ATOM-2') }] })).rejects.toMatchObject({ status: 409 });
    expect(await stockDe(m.id)).toBe(0);
    const estado = await prisma.ordenCompra.findUniqueOrThrow({ where: { id: o.id }, include: { items: true } });
    expect(estado).toMatchObject({ estado: 'PENDIENTE', items: [{ cantidadRecibida: 0 }] });
  });

  it('la base protege las reglas: lo recibido no pasa de lo pedido y el NIT solo admite digitos y es unico', async () => {
    const m = await nuevoMedicamento();
    const o = await orden([{ medicamentoId: m.id, cantidad: 10, costoUnitario: 3 }]);
    await expect(prisma.detalleOrdenCompra.update({ where: { id: o.items[0]!.id }, data: { cantidadRecibida: 11 } })).rejects.toThrow(/DOC_recibido_dentro_de_lo_pedido/);
    await expect(prisma.proveedor.create({ data: { nit: 'ABC1234567', razonSocial: 'X', contactoNombre: 'X', telefono: '1', email: 'x@x.test' } })).rejects.toThrow(/PROVEEDOR_nit_solo_digitos/);
    const p = await nuevoProveedor();
    await expect(s.proveedor.crear({ nit: p.nit, razonSocial: 'Duplicado', contactoNombre: 'X', telefono: '70000000', email: 'x@x.test' }, admin())).rejects.toMatchObject({ status: 409 });
  });

  it('un lote con menos de 6 meses se rechaza en la orden y la orden queda intacta', async () => {
    const m = await nuevoMedicamento();
    const o = await orden([{ medicamentoId: m.id, cantidad: 10, costoUnitario: 3 }]);
    const corto = { ...linea(o.items[0]!.id, 'CORTO', 10), fechaVencimiento: sumarMeses(HOY, 3) };
    await expect(s.ordenCompra.recibir(o.id, [corto], admin())).rejects.toMatchObject({ codigo: 'LOTE_VIDA_UTIL_INSUFICIENTE' });
    expect((await s.ordenCompra.obtener(o.id, admin())).estado).toBe('PENDIENTE');
    expect(await stockDe(m.id)).toBe(0);
  });

  it('la reposicion sugiere lo que esta bajo el punto de reorden y deja de hacerlo al pedirlo; el precio muestra el margen real', async () => {
    const m = await nuevoMedicamento({ stockMinimo: 5, puntoReorden: 20 });
    const sugerencia = async () => (await s.reposicion.sugerida({ sucursalId }, admin())).find((f) => f.medicamentoId === m.id);
    expect(await sugerencia()).toMatchObject({ stockDisponible: 0, cantidadSugerida: 40, urgencia: 'CRITICA' });

    const o = await orden([{ medicamentoId: m.id, cantidad: 40, costoUnitario: 4 }]);
    expect(await sugerencia()).toBeUndefined();
    await s.ordenCompra.recibir(o.id, [linea(o.items[0]!.id, 'REP-1', 40)], admin());

    const fila = async () => (await s.precio.listar({ texto: m.codigoBarras }))[0];
    expect(await fila()).toMatchObject({ costoReferencia: 4, margen: 1.5, bajoCosto: false }); // precio 10, costo 4
    expect(await s.precio.fijarPrecio(m.id, 6, admin())).toMatchObject({ margen: 0.5 });
    expect(await fila()).toMatchObject({ precioVentaBase: 6, margen: 0.5 });
  });
});
