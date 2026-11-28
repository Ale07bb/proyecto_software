import { apiDelete, apiGet, apiPost, apiPut } from './client';

export type ColorSemaforo = 'VENCIDO' | 'ROJO' | 'AMARILLO' | 'VERDE';

export interface Medicamento {
  id: number;
  codigoBarras: string;
  nombreComercial: string;
  principioActivo: string;
  concentracion: string;
  formaFarmaceutica: string;
  precioVentaBase: number;
  stockMinimo: number;
  puntoReorden: number;
  registroSanitario: string | null;
  estado: string;
}

export type DatosMedicamento = Omit<Medicamento, 'id' | 'estado'>;

export interface Lote {
  id: number;
  medicamentoId: number;
  medicamentoNombre: string;
  sucursalId: number;
  sucursalNombre: string;
  numeroLote: string;
  fechaFabricacion: string;
  fechaVencimiento: string;
  stockActual: number;
  costoUnitario: number;
  estado: string;
  semaforo: ColorSemaforo;
  diasParaVencer: number;
}

export interface ItemInventario {
  medicamentoId: number;
  medicamentoNombre: string;
  codigoBarras: string;
  sucursalId: number;
  sucursalNombre: string;
  stockDisponible: number;
  stockBloqueado: number;
  lotes: number;
  proximoVencimiento: string | null;
  semaforo: ColorSemaforo | null;
  stockMinimo: number;
  puntoReorden: number;
  bajoMinimo: boolean;
  enReorden: boolean;
}

export interface DatosRecepcion {
  medicamentoId: number;
  sucursalId: number;
  numeroLote: string;
  fechaFabricacion: string;
  fechaVencimiento: string;
  cantidad: number;
  costoUnitario: number;
}

export interface Movimiento {
  id: string;
  tipo: string;
  cantidad: number;
  stockResultante: number;
  referencia: string | null;
  usuarioNombre: string | null;
  fechaHora: string;
}

export interface Alerta {
  id: number;
  tipo: 'VENCIMIENTO_PROXIMO' | 'LOTE_VENCIDO' | 'STOCK_BAJO';
  nivel: 'ROJO' | 'AMARILLO';
  sucursalNombre: string;
  medicamentoNombre: string;
  mensaje: string;
  estado: string;
  creadaEn: string;
}

export interface Transferencia {
  id: number;
  estado: 'SOLICITADA' | 'APROBADA' | 'DESPACHADA' | 'RECEPCIONADA';
  origenId: number;
  origenNombre: string;
  destinoId: number;
  destinoNombre: string;
  fechaSolicitud: string;
  guiaRemision: string | null;
  items: { medicamentoId: number; medicamentoNombre: string; cantidad: number }[];
}

export interface GuiaRemision {
  numero: string;
  fechaDespacho: string;
  origen: { id: number; nombre: string };
  destino: { id: number; nombre: string };
  lotes: { medicamentoId: number; numeroLote: string; fechaVencimiento: string; cantidad: number }[];
  firma: string;
  firmaValida: boolean;
}

export interface Disponibilidad {
  sucursalId: number;
  sucursalNombre: string;
  disponible: number;
}

// Catalogo
export const listarMedicamentos = (texto?: string, estado?: string) => apiGet<Medicamento[]>('/medicamentos', { texto, estado });
export const obtenerPorCodigo = (codigo: string) => apiGet<Medicamento>(`/medicamentos/codigo/${encodeURIComponent(codigo)}`);
export const crearMedicamento = (d: DatosMedicamento) => apiPost<Medicamento>('/medicamentos', d);
export const actualizarMedicamento = (id: number, d: Partial<Omit<DatosMedicamento, 'codigoBarras'>>) => apiPut<Medicamento>(`/medicamentos/${id}`, d);
export const darDeBajaMedicamento = (id: number) => apiDelete(`/medicamentos/${id}`);

// Inventario
export const consultarInventario = (sucursalId?: number, texto?: string) => apiGet<ItemInventario[]>('/inventario', { sucursalId, texto });
export const listarLotes = (medicamentoId?: number, sucursalId?: number) => apiGet<Lote[]>('/lotes', { medicamentoId, sucursalId });
export const recibirLote = (d: DatosRecepcion) => apiPost<Lote>('/lotes', d);
export const consultarKardex = (loteId: number) => apiGet<{ lote: Lote; movimientos: Movimiento[] }>(`/kardex/${loteId}`);

// Alertas
export const listarAlertas = (estado = 'ABIERTA') => apiGet<Alerta[]>('/alertas', { estado });
export const generarAlertas = () => apiPost<{ creadas: number; resueltas: number; bloqueados: number }>('/alertas/generar');
export const atenderAlerta = (id: number) => apiPut<Alerta>(`/alertas/${id}/atender`, {});

// Transferencias
export const listarTransferencias = () => apiGet<Transferencia[]>('/transferencias');
export const solicitarTransferencia = (d: { origenId: number; destinoId: number; observacion?: string; items: { medicamentoId: number; cantidad: number }[] }) =>
  apiPost<Transferencia>('/transferencias', d);
export const avanzarTransferencia = (id: number, paso: 'aprobar' | 'despachar' | 'recibir') => apiPut<Transferencia>(`/transferencias/${id}/${paso}`, {});
export const obtenerGuia = (id: number) => apiGet<GuiaRemision>(`/transferencias/${id}/guia`);
export const consultarDisponibilidad = (medicamentoId: number) => apiGet<Disponibilidad[]>(`/inventario/disponibilidad/${medicamentoId}`);
