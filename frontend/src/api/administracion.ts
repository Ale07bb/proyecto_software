import { apiGet, apiPost, apiPut } from './client';
import type { Usuario } from './auth';

export interface Rol {
  id: number;
  nombre: string;
  descripcion: string;
  permisos: string[];
}

export interface NuevoUsuario {
  nombre: string;
  email: string;
  password: string;
  rolId: number;
  sucursalId: number;
}

export interface CambiosUsuario {
  nombre?: string;
  rolId?: number;
  sucursalId?: number;
  estado?: 'ACTIVO' | 'INACTIVO';
}

export interface RegistroBitacora {
  id: string;
  fechaHora: string;
  usuarioNombre: string | null;
  ip: string | null;
  accion: string;
  entidad: string;
  entidadId: string | null;
  detalle: unknown;
  resultado: string;
}

export interface PaginaBitacora {
  total: number;
  pagina: number;
  tamano: number;
  registros: RegistroBitacora[];
}

export const listarUsuarios = (texto?: string) => apiGet<Usuario[]>('/usuarios', { texto });
export const crearUsuario = (datos: NuevoUsuario) => apiPost<Usuario>('/usuarios', datos);
export const actualizarUsuario = (id: number, cambios: CambiosUsuario) => apiPut<Usuario>(`/usuarios/${id}`, cambios);
export const restablecerClave = (id: number, password: string) => apiPut<void>(`/usuarios/${id}/clave`, { password });
export const listarRoles = () => apiGet<Rol[]>('/roles');

export interface FiltroBitacora {
  accion?: string;
  desde?: string;
  hasta?: string;
  pagina?: number;
}
export const consultarBitacora = (f: FiltroBitacora) =>
  apiGet<PaginaBitacora>('/bitacora', { accion: f.accion, desde: f.desde, hasta: f.hasta, pagina: f.pagina, tamano: 20 });
