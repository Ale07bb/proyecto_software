import { apiGet, apiPost, apiPut } from './client';

export interface Proveedor {
  id: number;
  nit: string;
  razonSocial: string;
  contactoNombre: string;
  telefono: string;
  email: string;
  estado: 'ACTIVO' | 'INACTIVO';
}

export type DatosProveedor = Omit<Proveedor, 'id' | 'estado'>;

export type EstadoOrden = 'PENDIENTE' | 'PARCIAL' | 'RECIBIDA' | 'CANCELADA';

export interface ItemOrden {
  id: number;
  medicamentoId: number;
  medicamentoNombre: string;
  codigoBarras: string;
  precioVentaBase: number;
  cantidadPedida: number;
  cantidadRecibida: number;
  pendiente: number;
  costoUnitario: number;
  /** Proporcion: 0.4286 = 42,86 %. Nulo si no hay costo valido. */
  margen: number | null;
}

export interface OrdenCompra {
  id: number;
  numero: string;
  estado: EstadoOrden;
  proveedorId: number;
  proveedorNombre: string;
  sucursalId: number;
  sucursalNombre: string;
  fechaCreacion: string;
  fechaCierre: string | null;
  total: number;
  items: ItemOrden[];
}

export interface SolicitudOrden {
  proveedorId: number;
  sucursalId: number;
  items: { medicamentoId: number; cantidad: number; costoUnitario: number }[];
}

export interface LineaRecepcion {
  detalleId: number;
  numeroLote: string;
  fechaFabricacion: string;
  fechaVencimiento: string;
  cantidad: number;
}

export interface Sugerencia {
  sucursalId: number;
  sucursalNombre: string;
  medicamentoId: number;
  medicamentoNombre: string;
  codigoBarras: string;
  stockDisponible: number;
  stockMinimo: number;
  puntoReorden: number;
  enCamino: number;
  cantidadSugerida: number;
  urgencia: 'CRITICA' | 'REORDEN';
  proveedorSugeridoId: number | null;
  proveedorSugeridoNombre: string | null;
  costoReferencia: number | null;
}

export interface PrecioMedicamento {
  medicamentoId: number;
  codigoBarras: string;
  nombreComercial: string;
  precioVentaBase: number;
  costoReferencia: number | null;
  margen: number | null;
  bajoCosto: boolean;
}

// Proveedores
export const listarProveedores = (texto?: string) => apiGet<Proveedor[]>('/proveedores', { texto });
export const crearProveedor = (d: DatosProveedor) => apiPost<Proveedor>('/proveedores', d);
export const actualizarProveedor = (id: number, d: Partial<Omit<DatosProveedor, 'nit'>> & { estado?: Proveedor['estado'] }) => apiPut<Proveedor>(`/proveedores/${id}`, d);

// Ordenes de compra
export const listarOrdenes = (estado?: EstadoOrden) => apiGet<OrdenCompra[]>('/ordenes-compra', { estado });
export const crearOrden = (d: SolicitudOrden) => apiPost<OrdenCompra>('/ordenes-compra', d);
export const recibirOrden = (id: number, lineas: LineaRecepcion[]) => apiPut<OrdenCompra>(`/ordenes-compra/${id}/recibir`, { lineas });
export const cancelarOrden = (id: number) => apiPut<OrdenCompra>(`/ordenes-compra/${id}/cancelar`, {});

// Reposicion y precios
export const consultarReposicion = (sucursalId?: number) => apiGet<Sugerencia[]>('/reposicion/sugerida', { sucursalId });
export const listarPrecios = (texto?: string) => apiGet<PrecioMedicamento[]>('/precios', { texto });
export const fijarPrecio = (medicamentoId: number, precioVentaBase: number) => apiPut<PrecioMedicamento>(`/medicamentos/${medicamentoId}/precio`, { precioVentaBase });
