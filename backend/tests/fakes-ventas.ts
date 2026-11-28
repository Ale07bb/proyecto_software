import type { SucursalDTO } from '../src/repositories/sucursal.repository.js';
import type { VentaDTO, VentaRepository } from '../src/repositories/venta.repository.js';
import { AppError, ConflictError } from '../src/shared/errors.js';
import type { crearMundoInventario } from './fakes-inventario.js';

type MundoInventario = ReturnType<typeof crearMundoInventario>;

/** Mundo en memoria del lote A5: las ventas descuentan y reponen los mismos lotes y kardex del lote A3. */
export function crearMundoVentas(inv: MundoInventario, sucursales: SucursalDTO[]) {
  const ventas = new Map<number, VentaDTO>();
  let seq = 0;

  const mover = (loteId: number, tipo: string, cantidad: number, quien: { sucursalId: number; usuarioId: number; referencia: string; motivo?: string }) => {
    const lote = inv.lotes.get(loteId)!;
    inv.movimientos.push({ id: `v${inv.movimientos.length + 1}`, loteId, tipo, cantidad, stockResultante: lote.stockActual, sucursalId: quien.sucursalId, referencia: quien.referencia, motivo: quien.motivo ?? null, usuarioId: quien.usuarioId, usuarioNombre: null, fechaHora: new Date() });
  };

  const repoVentas: VentaRepository = {
    crear: async (v) => {
      // Se valida todo antes de tocar nada: igual que la transaccion real, no queda una venta a medias.
      for (const l of v.lineas) {
        const lote = inv.lotes.get(l.loteId)!;
        if (lote.estado !== 'VIGENTE' || lote.stockActual < l.cantidad) throw new AppError(409, 'STOCK_INSUFICIENTE', 'El stock cambio mientras se cobraba; vuelva a intentarlo');
      }
      const id = ++seq;
      const nroFactura = `F-${v.fecha.getUTCFullYear()}-${String(id).padStart(6, '0')}`;
      const lineas = v.lineas.map((l, i) => {
        const lote = inv.lotes.get(l.loteId)!;
        lote.stockActual -= l.cantidad;
        mover(l.loteId, 'SALIDA_VENTA', -l.cantidad, { sucursalId: v.sucursalId, usuarioId: v.usuarioId, referencia: nroFactura });
        return { id: i + 1, loteId: l.loteId, numeroLote: lote.numeroLote, fechaVencimiento: lote.fechaVencimiento, medicamentoId: lote.medicamentoId, medicamentoNombre: lote.medicamentoNombre, cantidad: l.cantidad, precioUnitario: l.precioUnitario, subtotal: l.subtotal, costoUnitario: lote.costoUnitario };
      });
      const venta: VentaDTO = {
        id, nroFactura, sucursalId: v.sucursalId, sucursalNombre: sucursales.find((s) => s.id === v.sucursalId)?.nombre ?? '?', usuarioId: v.usuarioId, usuarioNombre: 'Cajero',
        fechaHora: v.fecha, estado: 'COMPLETADA', totalBruto: v.totalBruto, iva: v.iva, it: v.it, totalNeto: v.totalNeto, motivoAnulacion: null, fechaAnulacion: null, lineas,
      };
      ventas.set(id, venta);
      return venta;
    },
    buscarPorId: async (id) => ventas.get(id) ?? null,
    listar: async ({ sucursalId, estado, limite }) =>
      [...ventas.values()].filter((v) => (sucursalId === undefined || v.sucursalId === sucursalId) && (!estado || v.estado === estado)).reverse().slice(0, limite),
    anular: async (id, a) => {
      const venta = ventas.get(id)!;
      if (venta.estado !== 'COMPLETADA') throw ConflictError('La venta ya esta anulada');
      for (const l of venta.lineas) {
        inv.lotes.get(l.loteId)!.stockActual += l.cantidad;
        mover(l.loteId, 'ANULACION_VENTA', l.cantidad, { sucursalId: venta.sucursalId, usuarioId: a.usuarioId, referencia: venta.nroFactura, motivo: a.motivo });
      }
      return Object.assign(venta, { estado: 'ANULADA', motivoAnulacion: a.motivo, fechaAnulacion: a.fecha });
    },
  };

  return { ventas, repoVentas };
}
