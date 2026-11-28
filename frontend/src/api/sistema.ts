import { apiGet } from './client';

export interface Salud {
  estado: string;
  servicio: string;
  hora: string;
}
export interface Sucursal {
  id: number;
  nombre: string;
  ciudad: string;
  direccion: string;
  telefono: string;
  estado: string;
}

export const obtenerSalud = () => apiGet<Salud>('/health');
export const listarSucursales = (ciudad?: string) => apiGet<Sucursal[]>('/sucursales', { ciudad });
