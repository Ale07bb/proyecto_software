import { apiGet, apiPost } from './client';

export interface RespaldoItem {
  id: number;
  archivo: string;
  tamanioBytes: number;
  tipo: string;
  estado: string;
  checksum: string | null;
  usuarioNombre?: string;
  fechaCreacion: string;
  expiraEn: string | null;
}

export const apiRespaldos = {
  listar: () => apiGet<RespaldoItem[]>('/respaldos'),

  generar: (tipo: 'COMPLETO' | 'DIFERENCIAL' = 'COMPLETO') =>
    apiPost<RespaldoItem>('/respaldos', { tipo }),

  restaurar: (id: number) =>
    apiPost<{ exitoso: boolean; mensaje: string; respaldo: RespaldoItem }>(`/respaldos/${id}/restaurar`),

  depurarExpirados: () =>
    apiPost<{ eliminados: number; mensaje: string }>('/respaldos/depurar-expirados'),
};
