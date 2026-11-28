import { apiGet } from './client';

export interface ReporteVentaItem {
  id: number;
  nroFactura: string;
  fecha: string;
  sucursalNombre: string;
  totalBruto: number;
  descuento: number;
  totalNeto: number;
  itemsCantidad: number;
  estado: string;
}

export interface ReporteRotacionItem {
  medicamentoId: number;
  codigoBarras: string;
  nombreComercial: string;
  formaFarmaceutica: string;
  ventasUnidades: number;
  stockActual: number;
  indiceRotacion: number;
  diasRotacion: number;
  clasificacion: string;
}

export interface ReporteProveedorItem {
  proveedorId: number;
  nit: string;
  razonSocial: string;
  totalOrdenes: number;
  montoTotalComprado: number;
  ordenesCompletadas: number;
}

export interface ReporteInventarioMensualItem {
  medicamentoId: number;
  codigoBarras: string;
  nombreComercial: string;
  sucursalNombre: string;
  numeroLote: string;
  fechaVencimiento: string;
  stockActual: number;
  costoUnitario: number;
  valorTotal: number;
  estado: string;
}

export interface ResumenFiscal {
  totalVentasBrutas: number;
  baseImponibleVentas: number;
  debitoFiscalIva: number;
  totalComprasBrutas: number;
  creditoFiscalIva: number;
  saldoIvaFavorFisco: number;
  saldoIvaFavorContribuyente: number;
  impuestoTransaccionesIt: number;
}

export interface KpisConsolidados {
  ventasMes: number;
  margenBrutoPorcentaje: number;
  valorInventario: number;
  unidadesVencidas: number;
  alertasActivas: number;
  comprasMes: number;
}

export const apiReportes = {
  ventas: (filtros?: { desde?: string; hasta?: string; sucursalId?: number }) =>
    apiGet<ReporteVentaItem[]>('/reportes/ventas', filtros),

  rotacion: (sucursalId?: number) =>
    apiGet<ReporteRotacionItem[]>('/reportes/rotacion', { sucursalId }),

  proveedores: (filtros?: { desde?: string; hasta?: string }) =>
    apiGet<ReporteProveedorItem[]>('/reportes/proveedores', filtros),

  inventarioMensual: (sucursalId?: number) =>
    apiGet<ReporteInventarioMensualItem[]>('/reportes/inventario-mensual', { sucursalId }),

  fiscal: (mes: number, anio: number, sucursalId?: number) =>
    apiGet<ResumenFiscal>('/reportes/fiscal', { mes, anio, sucursalId }),

  indicadores: (sucursalId?: number) =>
    apiGet<KpisConsolidados>('/reportes/indicadores', { sucursalId }),
};
