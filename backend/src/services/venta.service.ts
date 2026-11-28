import type { Logger } from 'pino';
import type { InventarioRepository } from '../repositories/inventario.repository.js';
import type { MedicamentoRepository } from '../repositories/medicamento.repository.js';
import type { LineaVentaDTO, NuevaVenta, VentaDTO, VentaRepository } from '../repositories/venta.repository.js';
import type { BitacoraService } from './bitacora.service.js';
import { planificarFefo, stockDespachable } from './inventario.reglas.js';
import { calcularTotales, ESTADO_ANULADA, subtotalLinea } from './ventas.reglas.js';
import { puedeOperarEn, sucursalVisible } from '../shared/alcance.js';
import type { Contexto } from '../shared/contexto.js';
import { AppError, ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../shared/errors.js';
import type { BusEventos, VentaEvento } from '../shared/eventos.js';
import { fechaLocal } from '../shared/fechas.js';

export interface DependenciasVenta {
  ventas: VentaRepository;
  lotes: InventarioRepository;
  medicamentos: MedicamentoRepository;
  bitacora: BitacoraService;
  eventos: BusEventos;
  log: Logger;
  ahora?: () => Date;
}

export interface SolicitudVenta {
  /** Solo el administrador puede vender en otra sucursal; los demas venden en la suya. */
  sucursalId?: number;
  items: { medicamentoId: number; cantidad: number }[];
}

export interface Comprobante extends VentaDTO {
  emisor: { razonSocial: string; sucursal: string };
}

const RAZON_SOCIAL = 'FARMACORP S.A.';
const LIMITE_LISTA = 100;

/** Punto de venta (RF-08 a RF-10, CU-02): una venta es una sola transaccion; la anulacion devuelve cada unidad a su lote. */
export class VentaService {
  private readonly d: DependenciasVenta;
  private readonly ahora: () => Date;

  constructor(deps: DependenciasVenta) {
    this.d = deps;
    this.ahora = deps.ahora ?? (() => new Date());
  }

  /** Elige los lotes por FEFO (si uno no alcanza, completa con el siguiente), calcula IVA e IT, descuenta y deja kardex, bitacora y evento. */
  async crear(s: SolicitudVenta, ctx: Contexto): Promise<VentaDTO> {
    const sucursalId = s.sucursalId ?? ctx.sucursalId ?? 0;
    if (!puedeOperarEn(ctx, sucursalId)) throw ForbiddenError('Solo puede vender en su sucursal');
    const fecha = this.ahora();
    const lineas = await this.planificarLineas(unificar(s.items), sucursalId, fechaLocal(fecha));
    const totales = calcularTotales(lineas.map((l) => l.subtotal));
    const venta = await this.d.ventas.crear({ usuarioId: ctx.usuarioId ?? 0, sucursalId, fecha, lineas, ...totales });
    this.d.log.info({ ventaId: venta.id, nroFactura: venta.nroFactura, sucursalId, total: venta.totalBruto, lineas: venta.lineas.length }, 'Venta confirmada');
    await this.d.bitacora.registrar({
      ...ctx, accion: 'VENTA_CONFIRMADA', entidad: 'VENTA', entidadId: venta.id,
      detalle: { nroFactura: venta.nroFactura, sucursalId, totalBruto: venta.totalBruto, iva: venta.iva, it: venta.it },
    });
    await this.d.eventos.emitir('venta.confirmada', aEvento(venta, fecha));
    return venta;
  }

  async listar(filtro: { sucursalId?: number; estado?: string; limite?: number }, ctx: Contexto): Promise<VentaDTO[]> {
    const { sucursalId, denegado } = sucursalVisible(ctx, filtro.sucursalId);
    if (denegado) throw ForbiddenError('Solo puede consultar su sucursal');
    return this.d.ventas.listar({ sucursalId, estado: filtro.estado, limite: Math.min(filtro.limite ?? 50, LIMITE_LISTA) });
  }

  async obtener(id: number, ctx: Contexto): Promise<VentaDTO> {
    const venta = await this.d.ventas.buscarPorId(id);
    if (!venta) throw NotFoundError('Venta');
    const { sucursalId, denegado } = sucursalVisible(ctx);
    if (denegado || (sucursalId !== undefined && sucursalId !== venta.sucursalId)) throw ForbiddenError('Solo puede consultar ventas de su sucursal');
    return venta;
  }

  /** Comprobante imprimible (RF-09): la venta con los datos del emisor. Una venta anulada se sigue mostrando, marcada como tal. */
  async comprobante(id: number, ctx: Contexto): Promise<Comprobante> {
    const venta = await this.obtener(id, ctx);
    return { ...venta, emisor: { razonSocial: RAZON_SOCIAL, sucursal: venta.sucursalNombre } };
  }

  /** Anulacion (RF-10): exige motivo, devuelve cada unidad a su lote de origen y avisa para el asiento inverso. */
  async anular(id: number, motivo: string, ctx: Contexto): Promise<VentaDTO> {
    const venta = await this.obtener(id, ctx);
    if (venta.estado === ESTADO_ANULADA) throw ConflictError('La venta ya esta anulada');
    if (!puedeOperarEn(ctx, venta.sucursalId)) throw ForbiddenError('Solo puede anular ventas de su sucursal');
    const fecha = this.ahora();
    const anulada = await this.d.ventas.anular(id, { usuarioId: ctx.usuarioId ?? 0, motivo, fecha });
    this.d.log.info({ ventaId: id, nroFactura: anulada.nroFactura, total: anulada.totalBruto }, 'Venta anulada');
    await this.d.bitacora.registrar({
      ...ctx, accion: 'VENTA_ANULADA', entidad: 'VENTA', entidadId: id,
      detalle: { nroFactura: anulada.nroFactura, totalBruto: anulada.totalBruto, motivo },
    });
    await this.d.eventos.emitir('venta.anulada', aEvento(anulada, fecha));
    return anulada;
  }

  private async planificarLineas(items: SolicitudVenta['items'], sucursalId: number, hoy: string): Promise<NuevaVenta['lineas']> {
    const lineas: NuevaVenta['lineas'] = [];
    for (const item of items) {
      const med = await this.d.medicamentos.buscarPorId(item.medicamentoId);
      if (!med) throw NotFoundError('Medicamento');
      if (med.estado !== 'ACTIVO') throw ConflictError(`${med.nombreComercial} esta dado de baja`);
      const lotes = await this.d.lotes.listarLotes({ sucursalId, medicamentoId: med.id });
      const plan = planificarFefo(lotes, item.cantidad, hoy);
      if (plan.faltante > 0) {
        const disponible = stockDespachable(lotes, hoy);
        this.d.log.warn({ medicamentoId: med.id, sucursalId, solicitado: item.cantidad, disponible }, 'Venta rechazada por stock insuficiente');
        throw new AppError(409, 'STOCK_INSUFICIENTE', `Stock insuficiente de ${med.nombreComercial}: hay ${disponible}`, { medicamentoId: med.id, disponible, solicitado: item.cantidad });
      }
      for (const a of plan.asignaciones) {
        lineas.push({ loteId: a.loteId, cantidad: a.cantidad, precioUnitario: med.precioVentaBase, subtotal: subtotalLinea(med.precioVentaBase, a.cantidad) });
      }
    }
    return lineas;
  }
}

/** Una linea por producto: si el mismo medicamento se escanea dos veces se suman las cantidades. */
const unificar = (items: SolicitudVenta['items']): SolicitudVenta['items'] => {
  const suma = new Map<number, number>();
  for (const i of items) suma.set(i.medicamentoId, (suma.get(i.medicamentoId) ?? 0) + i.cantidad);
  if (suma.size === 0) throw ValidationError({ items: 'La venta no tiene productos' });
  return [...suma].map(([medicamentoId, cantidad]) => ({ medicamentoId, cantidad }));
};

const costoDe = (lineas: readonly LineaVentaDTO[]): number =>
  Math.round(lineas.reduce((suma, l) => suma + l.cantidad * l.costoUnitario * 100, 0)) / 100;

const aEvento = (v: VentaDTO, fecha: Date): VentaEvento => ({
  ventaId: v.id, nroFactura: v.nroFactura, sucursalId: v.sucursalId, fecha,
  totalBruto: v.totalBruto, iva: v.iva, it: v.it, totalNeto: v.totalNeto, costoVentas: costoDe(v.lineas),
});
