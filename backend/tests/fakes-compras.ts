import type { OrdenCompraDTO, OrdenCompraRepository, UltimaCompra } from '../src/repositories/ordenCompra.repository.js';
import type { ProveedorDTO, ProveedorRepository } from '../src/repositories/proveedor.repository.js';
import type { SucursalDTO } from '../src/repositories/sucursal.repository.js';
import { ConflictError } from '../src/shared/errors.js';
import type { crearMundoInventario } from './fakes-inventario.js';

type MundoInventario = ReturnType<typeof crearMundoInventario>;

const ABIERTAS = ['PENDIENTE', 'PARCIAL'];

/** Mundo en memoria del lote A4: proveedores y ordenes de compra; la recepcion escribe en el mismo inventario que el lote A3. */
export function crearMundoCompras(inventario: MundoInventario, sucursales: SucursalDTO[]) {
  const proveedores = new Map<number, ProveedorDTO>();
  const ordenes = new Map<number, OrdenCompraDTO>();
  const seq = { proveedor: 0, orden: 0, detalle: 0 };

  const sembrarProveedor = (parcial: Partial<ProveedorDTO> = {}): ProveedorDTO => {
    const id = ++seq.proveedor;
    const p: ProveedorDTO = { id, nit: `10200300${id}`.slice(0, 10), razonSocial: `Proveedor ${id}`, contactoNombre: 'Contacto', telefono: '70000000', email: `p${id}@proveedor.test`, estado: 'ACTIVO', ...parcial };
    proveedores.set(id, p);
    return p;
  };

  /** Los nombres y el precio de venta se leen siempre del catalogo vigente, como hace el JOIN de la base real. */
  const completar = (o: OrdenCompraDTO): OrdenCompraDTO => ({
    ...o,
    proveedorNombre: proveedores.get(o.proveedorId)!.razonSocial,
    sucursalNombre: sucursales.find((s) => s.id === o.sucursalId)?.nombre ?? '?',
    items: o.items.map((i) => {
      const m = inventario.meds.get(i.medicamentoId)!;
      return { ...i, medicamentoNombre: m.nombreComercial, codigoBarras: m.codigoBarras, precioVentaBase: m.precioVentaBase };
    }),
  });
  const cambiarSiAbierta = (id: number, cambios: Partial<OrdenCompraDTO>): OrdenCompraDTO => {
    const o = ordenes.get(id)!;
    if (!ABIERTAS.includes(o.estado)) throw ConflictError('La orden ya no esta abierta (se recibio completa o se cancelo)');
    const nueva = { ...o, ...cambios };
    ordenes.set(id, nueva);
    return nueva;
  };

  const repoProveedores: ProveedorRepository = {
    listar: async ({ texto, estado }) =>
      [...proveedores.values()].filter((p) => (!estado || p.estado === estado) && (!texto || `${p.razonSocial} ${p.contactoNombre} ${p.nit}`.toLowerCase().includes(texto.toLowerCase()))),
    buscarPorId: async (id) => proveedores.get(id) ?? null,
    buscarPorNit: async (nit) => [...proveedores.values()].find((p) => p.nit === nit) ?? null,
    crear: async (d) => sembrarProveedor(d),
    actualizar: async (id, c) => {
      const p = { ...proveedores.get(id)!, ...c };
      proveedores.set(id, p);
      return p;
    },
    ordenesAbiertas: async (id) => [...ordenes.values()].filter((o) => o.proveedorId === id && ABIERTAS.includes(o.estado)).length,
  };

  const repoOrdenes: OrdenCompraRepository = {
    crear: async (d) => {
      const o: OrdenCompraDTO = {
        id: ++seq.orden, estado: 'PENDIENTE', proveedorId: d.proveedorId, proveedorNombre: '', sucursalId: d.sucursalId, sucursalNombre: '', creadorId: d.creadorId,
        observacion: d.observacion ?? null, fechaCreacion: new Date('2026-11-16T15:00:00Z'), fechaCierre: null,
        items: d.items.map((i) => ({ id: ++seq.detalle, medicamentoId: i.medicamentoId, medicamentoNombre: '', codigoBarras: '', precioVentaBase: 0, cantidadPedida: i.cantidad, cantidadRecibida: 0, costoUnitario: i.costoUnitario })),
      };
      ordenes.set(o.id, o);
      return completar(o);
    },
    buscarPorId: async (id) => (ordenes.has(id) ? completar(ordenes.get(id)!) : null),
    listar: async ({ estado, proveedorId, sucursalId }) =>
      [...ordenes.values()]
        .filter((o) => (!estado || o.estado === estado) && (proveedorId === undefined || o.proveedorId === proveedorId) && (sucursalId === undefined || o.sucursalId === sucursalId))
        .map(completar)
        .reverse(),
    recibir: async (id, r) => {
      const orden = ordenes.get(id)!;
      if (!ABIERTAS.includes(orden.estado)) throw ConflictError('La orden ya no esta abierta (se recibio completa o se cancelo)');
      // Primero se valida todo y despues se aplica: igual que la transaccion real, no queda nada a medias.
      for (const l of r.lineas) {
        const item = orden.items.find((i) => i.id === l.detalleId)!;
        if (item.cantidadRecibida + l.ingreso.cantidad > item.cantidadPedida) throw ConflictError('La cantidad recibida supera lo que falta de la orden; actualice la pantalla');
      }
      for (const l of r.lineas) {
        orden.items.find((i) => i.id === l.detalleId)!.cantidadRecibida += l.ingreso.cantidad;
        await inventario.repoInventario.ingresarLote(l.ingreso);
      }
      const completa = orden.items.every((i) => i.cantidadRecibida >= i.cantidadPedida);
      return completar(Object.assign(orden, { estado: completa ? 'RECIBIDA' : 'PARCIAL', fechaCierre: completa ? r.fecha : null }));
    },
    cancelar: async (id, fecha) => completar(cambiarSiAbierta(id, { estado: 'CANCELADA', fechaCierre: fecha })),
    enCamino: async (sucursalId) =>
      [...ordenes.values()]
        .filter((o) => ABIERTAS.includes(o.estado) && (sucursalId === undefined || o.sucursalId === sucursalId))
        .flatMap((o) => o.items.map((i) => ({ sucursalId: o.sucursalId, medicamentoId: i.medicamentoId, cantidad: i.cantidadPedida - i.cantidadRecibida })))
        .filter((i) => i.cantidad > 0),
    ultimasCompras: async () => {
      const ultimas = new Map<number, UltimaCompra>();
      for (const o of [...ordenes.values()].filter((x) => x.estado !== 'CANCELADA')) {
        for (const i of o.items) {
          ultimas.set(i.medicamentoId, { medicamentoId: i.medicamentoId, proveedorId: o.proveedorId, proveedorNombre: proveedores.get(o.proveedorId)!.razonSocial, costoUnitario: i.costoUnitario });
        }
      }
      return [...ultimas.values()];
    },
  };

  return { proveedores, ordenes, sembrarProveedor, repoProveedores, repoOrdenes };
}
