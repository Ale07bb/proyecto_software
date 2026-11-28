import type { PrismaClient } from '@prisma/client';

export interface RespaldoDTO {
  id: number;
  archivo: string;
  tamanioBytes: number;
  tipo: string;
  estado: string;
  checksum: string | null;
  creadoPor: number | null;
  usuarioNombre?: string;
  fechaCreacion: string;
  expiraEn: string | null;
}

export interface NuevoRespaldoParams {
  archivo: string;
  tamanioBytes: number;
  tipo?: string;
  estado?: string;
  checksum?: string;
  creadoPor?: number | null;
  expiraEn?: Date;
}

export interface RespaldoRepository {
  crear(datos: NuevoRespaldoParams): Promise<RespaldoDTO>;
  listar(): Promise<RespaldoDTO[]>;
  buscarPorId(id: number): Promise<RespaldoDTO | null>;
  actualizarEstado(id: number, estado: string): Promise<void>;
  eliminarExpirados(ahora?: Date): Promise<number>;
}

const mapearRespaldo = (reg: {
  id: number;
  archivo: string;
  tamanioBytes: bigint;
  tipo: string;
  estado: string;
  checksum: string | null;
  creadoPor: number | null;
  usuario?: { nombre: string } | null;
  fechaCreacion: Date;
  expiraEn: Date | null;
}): RespaldoDTO => ({
  id: reg.id,
  archivo: reg.archivo,
  tamanioBytes: Number(reg.tamanioBytes),
  tipo: reg.tipo,
  estado: reg.estado,
  checksum: reg.checksum,
  creadoPor: reg.creadoPor,
  usuarioNombre: reg.usuario?.nombre,
  fechaCreacion: reg.fechaCreacion.toISOString(),
  expiraEn: reg.expiraEn?.toISOString() ?? null,
});

export const crearRespaldoRepository = (prisma: PrismaClient): RespaldoRepository => ({
  crear: async (datos) => {
    const reg = await prisma.respaldo.create({
      data: {
        archivo: datos.archivo,
        tamanioBytes: BigInt(datos.tamanioBytes),
        tipo: datos.tipo ?? 'COMPLETO',
        estado: datos.estado ?? 'EXITOSO',
        checksum: datos.checksum ?? null,
        creadoPor: datos.creadoPor ?? null,
        expiraEn: datos.expiraEn ?? null,
      },
      include: { usuario: true },
    });
    return mapearRespaldo(reg);
  },

  listar: async () => {
    const items = await prisma.respaldo.findMany({
      include: { usuario: true },
      orderBy: { fechaCreacion: 'desc' },
    });
    return items.map(mapearRespaldo);
  },

  buscarPorId: async (id) => {
    const reg = await prisma.respaldo.findUnique({
      where: { id },
      include: { usuario: true },
    });
    return reg ? mapearRespaldo(reg) : null;
  },

  actualizarEstado: async (id, estado) => {
    await prisma.respaldo.update({ where: { id }, data: { estado } });
  },

  eliminarExpirados: async (ahora = new Date()) => {
    const res = await prisma.respaldo.deleteMany({
      where: { expiraEn: { lte: ahora } },
    });
    return res.count;
  },
});
