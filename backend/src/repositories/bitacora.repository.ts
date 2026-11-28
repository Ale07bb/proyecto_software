import type { Prisma, PrismaClient } from '@prisma/client';

export interface EntradaBitacora {
  usuarioId?: number | null;
  ip?: string | null;
  accion: string;
  entidad: string;
  entidadId?: string | number | null;
  detalle?: Record<string, unknown> | null;
  resultado?: 'OK' | 'ERROR';
}

export interface RegistroBitacora {
  id: string;
  fechaHora: Date;
  usuarioId: number | null;
  usuarioNombre: string | null;
  ip: string | null;
  accion: string;
  entidad: string;
  entidadId: string | null;
  detalle: unknown;
  resultado: string;
}

export interface FiltroBitacora {
  usuarioId?: number;
  accion?: string;
  entidad?: string;
  desde?: Date;
  hasta?: Date;
  pagina: number;
  tamano: number;
}

export interface PaginaBitacora {
  total: number;
  pagina: number;
  tamano: number;
  registros: RegistroBitacora[];
}

/** Solo se puede insertar y consultar; el trigger de la base rechaza UPDATE y DELETE. */
export interface BitacoraRepository {
  crear(entrada: EntradaBitacora): Promise<void>;
  listar(filtro: FiltroBitacora): Promise<PaginaBitacora>;
}

export const crearBitacoraRepository = (db: PrismaClient): BitacoraRepository => ({
  crear: async (e) => {
    await db.bitacoraAuditoria.create({
      data: {
        usuarioId: e.usuarioId ?? null,
        ip: e.ip ?? null,
        accion: e.accion,
        entidad: e.entidad,
        entidadId: e.entidadId === null || e.entidadId === undefined ? null : String(e.entidadId),
        detalle: (e.detalle ?? undefined) as Prisma.InputJsonValue | undefined,
        resultado: e.resultado ?? 'OK',
      },
    });
  },
  listar: async (f) => {
    const where: Prisma.BitacoraAuditoriaWhereInput = {
      ...(f.usuarioId && { usuarioId: f.usuarioId }),
      ...(f.accion && { accion: f.accion }),
      ...(f.entidad && { entidad: f.entidad }),
      ...((f.desde || f.hasta) && { fechaHora: { ...(f.desde && { gte: f.desde }), ...(f.hasta && { lte: f.hasta }) } }),
    };
    const [total, filas] = await Promise.all([
      db.bitacoraAuditoria.count({ where }),
      db.bitacoraAuditoria.findMany({
        where,
        include: { usuario: { select: { nombre: true } } },
        orderBy: { id: 'desc' },
        skip: (f.pagina - 1) * f.tamano,
        take: f.tamano,
      }),
    ]);
    return {
      total,
      pagina: f.pagina,
      tamano: f.tamano,
      registros: filas.map((r) => ({
        id: r.id.toString(), // BigInt no es serializable a JSON
        fechaHora: r.fechaHora,
        usuarioId: r.usuarioId,
        usuarioNombre: r.usuario?.nombre ?? null,
        ip: r.ip,
        accion: r.accion,
        entidad: r.entidad,
        entidadId: r.entidadId,
        detalle: r.detalle,
        resultado: r.resultado,
      })),
    };
  },
});
