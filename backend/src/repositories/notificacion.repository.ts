import type { PrismaClient, Prisma } from '@prisma/client';

export interface NotificacionDTO {
  id: number;
  canal: string;
  destino: string;
  asunto: string;
  mensaje: string;
  estado: string;
  metadata?: unknown;
  usuarioId: number | null;
  sucursalId: number | null;
  creadaEn: string;
}

export interface NuevaNotificacionParams {
  canal: string;
  destino: string;
  asunto: string;
  mensaje: string;
  estado?: string;
  usuarioId?: number | null;
  sucursalId?: number | null;
  metadata?: unknown;
}

export interface NotificacionRepository {
  crear(datos: NuevaNotificacionParams): Promise<NotificacionDTO>;
  listar(filtros?: { canal?: string; estado?: string; limite?: number }): Promise<NotificacionDTO[]>;
  contarPorEstado(): Promise<Record<string, number>>;
}

export const crearNotificacionRepository = (prisma: PrismaClient): NotificacionRepository => ({
  crear: async (datos) => {
    const reg = await prisma.notificacion.create({
      data: {
        canal: datos.canal,
        destino: datos.destino,
        asunto: datos.asunto,
        mensaje: datos.mensaje,
        estado: datos.estado ?? 'ENVIADO',
        usuarioId: datos.usuarioId ?? null,
        sucursalId: datos.sucursalId ?? null,
        metadata: (datos.metadata as Prisma.InputJsonValue) ?? undefined,
      },
    });

    return {
      id: reg.id,
      canal: reg.canal,
      destino: reg.destino,
      asunto: reg.asunto,
      mensaje: reg.mensaje,
      estado: reg.estado,
      metadata: reg.metadata,
      usuarioId: reg.usuarioId,
      sucursalId: reg.sucursalId,
      creadaEn: reg.creadaEn.toISOString(),
    };
  },

  listar: async (filtros) => {
    const where: Record<string, unknown> = {};
    if (filtros?.canal) where.canal = filtros.canal;
    if (filtros?.estado) where.estado = filtros.estado;

    const items = await prisma.notificacion.findMany({
      where,
      orderBy: { creadaEn: 'desc' },
      take: filtros?.limite ?? 50,
    });

    return items.map((reg) => ({
      id: reg.id,
      canal: reg.canal,
      destino: reg.destino,
      asunto: reg.asunto,
      mensaje: reg.mensaje,
      estado: reg.estado,
      metadata: reg.metadata,
      usuarioId: reg.usuarioId,
      sucursalId: reg.sucursalId,
      creadaEn: reg.creadaEn.toISOString(),
    }));
  },

  contarPorEstado: async () => {
    const agrupado = await prisma.notificacion.groupBy({
      by: ['estado'],
      _count: { _all: true },
    });
    return agrupado.reduce((acc, g) => {
      acc[g.estado] = g._count._all;
      return acc;
    }, {} as Record<string, number>);
  },
});
