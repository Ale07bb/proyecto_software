import { apiGet, apiPost } from './client';

export type CanalNotificacion = 'EMAIL' | 'SMS' | 'PUSH';

export interface NotificacionItem {
  id: number;
  canal: CanalNotificacion;
  destino: string;
  asunto: string;
  mensaje: string;
  estado: string;
  metadata?: unknown;
  creadaEn: string;
}

export interface EnviarNotificacionParams {
  canal: CanalNotificacion;
  destino: string;
  asunto: string;
  mensaje: string;
  sucursalId?: number;
}

export const apiNotificaciones = {
  listar: (filtros?: { canal?: string; estado?: string; limite?: number }) =>
    apiGet<NotificacionItem[]>('/notificaciones', filtros),

  resumen: () => apiGet<Record<string, number>>('/notificaciones/resumen'),

  enviar: (datos: EnviarNotificacionParams) =>
    apiPost<NotificacionItem>('/notificaciones', datos),
};
