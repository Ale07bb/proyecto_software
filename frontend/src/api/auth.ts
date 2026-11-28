import { apiGet, apiPost } from './client';

export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  estado: string;
  sucursalId: number;
  sucursalNombre: string;
  rolId: number;
  rol: string;
  permisos: string[];
  totpActivo: boolean;
}

export type ResultadoLogin =
  | { estado: 'OK'; token: string; usuario: Usuario }
  | { estado: 'REQUIERE_2FA'; tokenTemporal: string }
  | { estado: 'REQUIERE_ENROLAR_2FA'; tokenTemporal: string };

export interface Activacion2fa {
  secreto: string;
  otpauthUrl: string;
  qr: string;
}

export const iniciarSesion = (email: string, password: string) => apiPost<ResultadoLogin>('/auth/login', { email, password });
export const verificar2fa = (tokenTemporal: string, codigo: string) =>
  apiPost<ResultadoLogin>('/auth/2fa/verificar', { codigo }, tokenTemporal);
export const activar2fa = (token: string) => apiPost<Activacion2fa>('/auth/2fa/activar', {}, token);
export const confirmar2fa = (token: string, codigo: string) =>
  apiPost<ResultadoLogin | { estado: 'ACTIVADO' }>('/auth/2fa/confirmar', { codigo }, token);
export const obtenerSesion = (token: string) => apiGet<Usuario>('/auth/me', undefined, token);
export const cerrarSesionApi = () => apiPost<void>('/auth/logout');
