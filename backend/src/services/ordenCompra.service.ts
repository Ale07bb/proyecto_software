import type { Logger } from 'pino';
import type { MedicamentoRepository } from '../repositories/medicamento.repository.js';
import type { ItemOrdenDTO, OrdenCompraDTO, OrdenCompraRepository } from '../repositories/ordenCompra.repository.js';
import type { ProveedorRepository } from '../repositories/proveedor.repository.js';
import type { SucursalRepository } from '../repositories/sucursal.repository.js';
import type { BitacoraService } from './bitacora.service.js';
import { margen, numeroOrden, ordenAbierta, totalOrden } from './compras.reglas.js';
import type { InventarioService } from './inventario.service.js';
import { puedeOperarEn, sucursalVisible } from '../shared/alcance.js';
import type { Contexto } from '../shared/contexto.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../shared/errors.js';
import type { BusEventos } from '../shared/eventos.js';
import type { FechaIso } from '../shared/fechas.js';

export interface DependenciasOrdenCompra {
  ordenes: OrdenCompraRepository;
  proveedores: ProveedorRepository;
  medicamentos: MedicamentoRepository;
  sucursales: SucursalRepository;
  inventario: InventarioService;
  bitacora: BitacoraService;
  eventos: BusEventos;
  log: Logger;
  ahora?: () => Date;
}

export interface SolicitudOrden {
  proveedorId: number;
  sucursalId: number;
  observacion?: string;
  items: { medicamentoId: number; cantidad: number; costoUnitario: number }[];
}

/** Una linea de lo que llego: a que renglon de la orden corresponde y los datos del lote que trae. */
export interface LineaRecepcion {
  detalleId: number;
  numeroLote: string;
  fechaFabricacion: FechaIso;
  fechaVencimiento: FechaIso;
  cantidad: number;
}

export interface ItemOrden extends ItemOrdenDTO {
  pendiente: number;
  /** (precio de venta - costo) / costo; null si el costo no es valido. */
  margen: number | null;
}

export interface OrdenCompra extends Omit<OrdenCompraDTO, 'items'> {
  numero: string;
  total: number;
  items: ItemOrden[];
}

export interface FiltroOrdenes {
  estado?: string;
  proveedorId?: number;
  sucursalId?: number;
}

/** Ordenes de compra y su recepcion (RF-12): PENDIENTE -> PARCIAL -> RECIBIDA, o CANCELADA. */
export class OrdenCompraService {
  private readonly d: DependenciasOrdenCompra;
  private readonly ahora: () => Date;

  constructor(deps: DependenciasOrdenCompra) {
    this.d = deps;
    this.ahora = deps.ahora ?? (() => new Date());
  }

  async crear(s: SolicitudOrden, ctx: Contexto): Promise<OrdenCompra> {
    await this.validarSolicitud(s);
    const creada = await this.d.ordenes.crear({ ...s, creadorId: ctx.usuarioId ?? 0 });
    const vista = aVista(creada);
    this.d.log.info({ ordenId: creada.id, numero: vista.numero, proveedorId: s.proveedorId, sucursalId: s.sucursalId, total: vista.total }, 'Orden de compra creada');
    await this.auditar('ORDEN_COMPRA_CREADA', vista, ctx, { total: vista.total, items: s.items });
    return vista;
  }

  async listar(filtro: FiltroOrdenes, ctx: Contexto): Promise<OrdenCompra[]> {
    const { sucursalId, denegado } = sucursalVisible(ctx, filtro.sucursalId);
    if (denegado) throw ForbiddenError('Solo puede consultar su sucursal');
    return (await this.d.ordenes.listar({ ...filtro, sucursalId })).map(aVista);
  }

  async obtener(id: number, ctx: Contexto): Promise<OrdenCompra> {
    return aVista(await this.cargar(id, ctx));
  }

  /**
   * Recepcion contra orden (CU-01): cada linea pasa por las mismas reglas que una recepcion directa (6 meses de vida util,
   * costo promedio, kardex) y todo se guarda en una sola transaccion. Puede ser parcial. Al terminar emite "compra.recibida".
   */
  async recibir(id: number, lineas: LineaRecepcion[], ctx: Contexto): Promise<OrdenCompra> {
    const orden = await this.cargar(id, ctx);
    const numero = numeroOrden(orden.id, orden.fechaCreacion);
    if (!ordenAbierta(orden.estado)) throw ConflictError(`La orden ${numero} esta ${orden.estado}`);
    if (!puedeOperarEn(ctx, orden.sucursalId)) throw ForbiddenError('Solo puede recibir mercaderia en su sucursal');
    const preparadas = await this.prepararLineas(orden, lineas, numero, ctx);
    const fecha = this.ahora();
    const actualizada = aVista(await this.d.ordenes.recibir(id, { fecha, lineas: preparadas.map((p) => ({ detalleId: p.detalle.id, ingreso: p.ingreso })) }));
    const recibido = preparadas.map((p) => ({ medicamentoId: p.detalle.medicamentoId, numeroLote: p.ingreso.numeroLote, cantidad: p.ingreso.cantidad, costoUnitario: p.detalle.costoUnitario }));
    const total = totalOrden(recibido);
    this.d.log.info({ ordenId: id, numero, estado: actualizada.estado, lotes: recibido.length, total }, 'Orden de compra recibida');
    await this.auditar('ORDEN_COMPRA_RECIBIDA', actualizada, ctx, { estado: actualizada.estado, lotes: recibido, total });
    await this.d.eventos.emitir('compra.recibida', {
      ordenId: id, numero, proveedorId: orden.proveedorId, sucursalId: orden.sucursalId, fecha, total, lineas: recibido,
    });
    return actualizada;
  }

  /** Cancela lo que falta por llegar; lo ya recibido se queda en el inventario. */
  async cancelar(id: number, ctx: Contexto): Promise<OrdenCompra> {
    const orden = await this.cargar(id, ctx);
    if (!ordenAbierta(orden.estado)) throw ConflictError(`La orden ya esta ${orden.estado}`);
    const cancelada = aVista(await this.d.ordenes.cancelar(id, this.ahora()));
    this.d.log.info({ ordenId: id, numero: cancelada.numero, antes: orden.estado }, 'Orden de compra cancelada');
    await this.auditar('ORDEN_COMPRA_CANCELADA', cancelada, ctx, { estadoAnterior: orden.estado });
    return cancelada;
  }

  /** Carga la orden y exige que el usuario pueda verla (los roles locales solo ven su sucursal). */
  private async cargar(id: number, ctx: Contexto): Promise<OrdenCompraDTO> {
    const orden = await this.d.ordenes.buscarPorId(id);
    if (!orden) throw NotFoundError('Orden de compra');
    const { sucursalId, denegado } = sucursalVisible(ctx);
    if (denegado || (sucursalId !== undefined && sucursalId !== orden.sucursalId)) throw ForbiddenError('Solo puede consultar ordenes de su sucursal');
    return orden;
  }

  private async validarSolicitud(s: SolicitudOrden): Promise<void> {
    const repetidos = s.items.map((i) => i.medicamentoId).filter((m, pos, todos) => todos.indexOf(m) !== pos);
    if (repetidos.length > 0) throw ValidationError({ items: `Medicamento repetido en la orden (ids: ${[...new Set(repetidos)].join(', ')})` });
    const proveedor = await this.d.proveedores.buscarPorId(s.proveedorId);
    if (!proveedor) throw NotFoundError('Proveedor');
    if (proveedor.estado !== 'ACTIVO') throw ConflictError('El proveedor esta dado de baja');
    const sucursal = await this.d.sucursales.buscarPorId(s.sucursalId);
    if (!sucursal) throw NotFoundError('Sucursal');
    if (sucursal.estado !== 'ACTIVA') throw ConflictError('La sucursal de destino no esta activa');
    for (const item of s.items) {
      const med = await this.d.medicamentos.buscarPorId(item.medicamentoId);
      if (!med) throw NotFoundError('Medicamento');
      if (med.estado !== 'ACTIVO') throw ConflictError(`${med.nombreComercial} esta dado de baja`);
    }
  }

  /** Valida cada linea contra lo pendiente de la orden y le aplica las reglas de recepcion de inventario. */
  private async prepararLineas(orden: OrdenCompraDTO, lineas: LineaRecepcion[], numero: string, ctx: Contexto) {
    const usadas = new Set<number>();
    const preparadas = [];
    for (const linea of lineas) {
      if (usadas.has(linea.detalleId)) throw ValidationError({ lineas: 'Cada renglon de la orden se recibe una sola vez por recepcion' });
      usadas.add(linea.detalleId);
      const detalle = orden.items.find((i) => i.id === linea.detalleId);
      if (!detalle) throw ValidationError({ lineas: `El renglon ${linea.detalleId} no pertenece a esta orden` });
      const pendiente = detalle.cantidadPedida - detalle.cantidadRecibida;
      if (linea.cantidad > pendiente) {
        throw new AppError(422, 'RECEPCION_EXCEDE_PEDIDO', `${detalle.medicamentoNombre}: se esperan como maximo ${pendiente} unidades`, {
          detalleId: detalle.id, pendiente, recibido: linea.cantidad,
        });
      }
      const ingreso = await this.d.inventario.prepararIngreso(
        { medicamentoId: detalle.medicamentoId, sucursalId: orden.sucursalId, numeroLote: linea.numeroLote, fechaFabricacion: linea.fechaFabricacion, fechaVencimiento: linea.fechaVencimiento, cantidad: linea.cantidad, costoUnitario: detalle.costoUnitario },
        ctx,
        numero,
      );
      preparadas.push({ detalle, ingreso });
    }
    return preparadas;
  }

  private auditar(accion: string, o: OrdenCompra, ctx: Contexto, extra: Record<string, unknown>): Promise<void> {
    return this.d.bitacora.registrar({
      ...ctx, accion, entidad: 'ORDEN_COMPRA', entidadId: o.id,
      detalle: { numero: o.numero, proveedorId: o.proveedorId, sucursalId: o.sucursalId, ...extra },
    });
  }
}

const aVista = (o: OrdenCompraDTO): OrdenCompra => ({
  ...o,
  numero: numeroOrden(o.id, o.fechaCreacion),
  total: totalOrden(o.items.map((i) => ({ cantidad: i.cantidadPedida, costoUnitario: i.costoUnitario }))),
  items: o.items.map((i) => ({ ...i, pendiente: i.cantidadPedida - i.cantidadRecibida, margen: margen(i.precioVentaBase, i.costoUnitario) })),
});
