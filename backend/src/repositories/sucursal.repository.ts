import type { PrismaClient } from '@prisma/client';

export interface SucursalDTO {
  id: number;
  nombre: string;
  ciudad: string;
  direccion: string;
  telefono: string;
  estado: string;
}

export interface FiltroSucursal {
  ciudad?: string;
  estado?: string;
}

/** Contrato de la capa de datos: el service depende de esta interfaz, no de Prisma (patron DAO / Repository). */
export interface SucursalRepository {
  listar(filtro: FiltroSucursal): Promise<SucursalDTO[]>;
  buscarPorId(id: number): Promise<SucursalDTO | null>;
}

export const crearSucursalRepository = (db: PrismaClient): SucursalRepository => ({
  listar: (filtro) =>
    db.sucursal.findMany({
      where: { ...(filtro.ciudad && { ciudad: filtro.ciudad }), ...(filtro.estado && { estado: filtro.estado }) },
      orderBy: [{ ciudad: 'asc' }, { nombre: 'asc' }],
    }),
  buscarPorId: (id) => db.sucursal.findUnique({ where: { id } }),
});
