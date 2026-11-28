import type { PrismaClient } from '@prisma/client';
import { esPermiso, type Permiso } from '../shared/permisos.js';

export interface RolDTO {
  id: number;
  nombre: string;
  descripcion: string;
  permisos: Permiso[];
}

export interface RolRepository {
  listar(): Promise<RolDTO[]>;
  buscarPorId(id: number): Promise<RolDTO | null>;
  actualizarPermisos(id: number, permisos: Permiso[]): Promise<RolDTO>;
}

/** permisos_json es TEXT en el diccionario de datos: se guarda como arreglo JSON y se filtra al leer. */
export const parsearPermisos = (json: string): Permiso[] => {
  try {
    const dato: unknown = JSON.parse(json);
    return Array.isArray(dato) ? dato.filter((p): p is Permiso => typeof p === 'string' && esPermiso(p)) : [];
  } catch {
    return [];
  }
};

const aDTO = (r: { id: number; nombre: string; descripcion: string; permisos: string }): RolDTO => ({
  id: r.id,
  nombre: r.nombre,
  descripcion: r.descripcion,
  permisos: parsearPermisos(r.permisos),
});

export const crearRolRepository = (db: PrismaClient): RolRepository => ({
  listar: async () => (await db.rol.findMany({ orderBy: { id: 'asc' } })).map(aDTO),
  buscarPorId: async (id) => {
    const r = await db.rol.findUnique({ where: { id } });
    return r ? aDTO(r) : null;
  },
  actualizarPermisos: async (id, permisos) =>
    aDTO(await db.rol.update({ where: { id }, data: { permisos: JSON.stringify(permisos) } })),
});
