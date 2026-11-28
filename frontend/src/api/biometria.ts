import { apiGet, apiPost } from './client';

export interface AccesoBiometricoItem {
  id: number;
  usuarioId: number;
  usuarioNombre?: string;
  rolNombre?: string;
  sucursalId: number;
  sucursalNombre?: string;
  fechaHora: string;
  operacion: string;
  resultado: 'AUTORIZADO' | 'DENEGADO';
}

export interface ResultadoVerificacionBiometrica {
  resultado: 'AUTORIZADO' | 'DENEGADO';
  autorizado: boolean;
  motivo?: string;
  registro: AccesoBiometricoItem;
}

export const apiBiometria = {
  desafio: (usuarioId?: number) =>
    apiPost<{ desafio: string; expiraEn: number }>('/biometria/desafio', { usuarioId }),

  registrar: (datos: { credentialId: string; publicKey: string; dispositivo?: string }) =>
    apiPost<{ id: number; credentialId: string }>('/biometria/registrar', datos),

  verificar: (datos: {
    usuarioId?: number;
    sucursalId?: number;
    rolNombre?: string;
    desafio?: string;
    credentialId?: string;
    lectorSimulado?: boolean;
  }) => apiPost<ResultadoVerificacionBiometrica>('/biometria/verificar', datos),

  accesos: (filtros?: { sucursalId?: number; resultado?: string; limite?: number }) =>
    apiGet<AccesoBiometricoItem[]>('/biometria/accesos', filtros),
};
