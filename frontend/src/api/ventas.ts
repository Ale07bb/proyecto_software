import { apiGet, apiPost } from './client';

export interface LineaVenta {
  id: number;
  numeroLote: string;
  fechaVencimiento: string;
  medicamentoId: number;
  medicamentoNombre: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export interface Venta {
  id: number;
  nroFactura: string;
  sucursalId: number;
  sucursalNombre: string;
  usuarioNombre: string;
  fechaHora: string;
  estado: 'COMPLETADA' | 'ANULADA';
  totalBruto: number;
  iva: number;
  it: number;
  totalNeto: number;
  motivoAnulacion: string | null;
  lineas: LineaVenta[];
}

export interface Comprobante extends Venta {
  emisor: { razonSocial: string; sucursal: string };
}

export interface ItemVenta {
  medicamentoId: number;
  cantidad: number;
}

export const registrarVenta = (items: ItemVenta[]) => apiPost<Venta>('/ventas', { items });
export const listarVentas = () => apiGet<Venta[]>('/ventas');
export const obtenerComprobante = (id: number) => apiGet<Comprobante>(`/ventas/${id}/comprobante`);
export const anularVenta = (id: number, motivo: string) => apiPost<Venta>(`/ventas/${id}/anular`, { motivo });
