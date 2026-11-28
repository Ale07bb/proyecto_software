import type { PrismaClient } from '@prisma/client';
import type { Permiso } from '../shared/permisos.js';
import { parsearPermisos } from './rol.repository.js';

export interface UsuarioDTO {
  id: number;
  nombre: string;
  email: string;
  estado: string;
  sucursalId: number;
  sucursalNombre: string;
  rolId: number;
  rol: string;
  permisos: Permiso[];
  totpActivo: boolean;
}

/** Version interna con los datos de seguridad; nunca sale por la API. */
export interface UsuarioSeguro extends UsuarioDTO {
  passwordHash: string;
  intentosFallidos: number;
  bloqueadoHasta: Date | null;
  totpSecreto: string | null;
}

export interface FiltroUsuario {
  rolId?: number;
  sucursalId?: number;
  estado?: string;
  texto?: string;
}

export interface NuevoUsuario {
  nombre: string;
  email: string;
  passwordHash: string;
  rolId: number;
  sucursalId: number;
}

export interface CambiosUsuario {
  nombre?: string;
  rolId?: number;
  sucursalId?: number;
  estado?: string;
  passwordHash?: string;
}

export interface UsuarioRepository {
  buscarPorEmail(email: string): Promise<UsuarioSeguro | null>;
  buscarPorId(id: number): Promise<UsuarioSeguro | null>;
  listar(filtro: FiltroUsuario): Promise<UsuarioDTO[]>;
  crear(datos: NuevoUsuario): Promise<UsuarioSeguro>;
  actualizar(id: number, cambios: CambiosUsuario): Promise<UsuarioSeguro>;
  registrarFallo(id: number, intentos: number, bloqueadoHasta: Date | null): Promise<void>;
  registrarExito(id: number): Promise<void>;
  guardarTotp(id: number, secreto: string | null, activo: boolean): Promise<void>;
}

const include = { rol: true, sucursal: true } as const;

type Fila = NonNullable<Awaited<ReturnType<PrismaClient['usuario']['findUnique']>>> & {
  rol: { nombre: string; permisos: string };
  sucursal: { nombre: string };
};

export const aUsuarioSeguro = (u: Fila): UsuarioSeguro => ({
  id: u.id,
  nombre: u.nombre,
  email: u.email,
  estado: u.estado,
  sucursalId: u.sucursalId,
  sucursalNombre: u.sucursal.nombre,
  rolId: u.rolId,
  rol: u.rol.nombre,
  permisos: parsearPermisos(u.rol.permisos),
  totpActivo: u.totpActivo,
  passwordHash: u.passwordHash,
  intentosFallidos: u.intentosFallidos,
  bloqueadoHasta: u.bloqueadoHasta,
  totpSecreto: u.totpSecreto,
});

/** Quita los datos de seguridad antes de responder por HTTP. */
export const aPublico = (u: UsuarioSeguro | UsuarioDTO): UsuarioDTO => ({
  id: u.id,
  nombre: u.nombre,
  email: u.email,
  estado: u.estado,
  sucursalId: u.sucursalId,
  sucursalNombre: u.sucursalNombre,
  rolId: u.rolId,
  rol: u.rol,
  permisos: u.permisos,
  totpActivo: u.totpActivo,
});

export const crearUsuarioRepository = (db: PrismaClient): UsuarioRepository => ({
  buscarPorEmail: async (email) => {
    const u = await db.usuario.findUnique({ where: { email }, include });
    return u ? aUsuarioSeguro(u) : null;
  },
  buscarPorId: async (id) => {
    const u = await db.usuario.findUnique({ where: { id }, include });
    return u ? aUsuarioSeguro(u) : null;
  },
  listar: async (f) => {
    const filas = await db.usuario.findMany({
      where: {
        ...(f.rolId && { rolId: f.rolId }),
        ...(f.sucursalId && { sucursalId: f.sucursalId }),
        ...(f.estado && { estado: f.estado }),
        ...(f.texto && {
          OR: [
            { nombre: { contains: f.texto, mode: 'insensitive' as const } },
            { email: { contains: f.texto, mode: 'insensitive' as const } },
          ],
        }),
      },
      include,
      orderBy: { nombre: 'asc' },
    });
    return filas.map((u) => aPublico(aUsuarioSeguro(u)));
  },
  crear: async (d) => aUsuarioSeguro(await db.usuario.create({ data: d, include })),
  actualizar: async (id, c) => aUsuarioSeguro(await db.usuario.update({ where: { id }, data: c, include })),
  registrarFallo: async (id, intentos, bloqueadoHasta) => {
    await db.usuario.update({ where: { id }, data: { intentosFallidos: intentos, bloqueadoHasta } });
  },
  registrarExito: async (id) => {
    await db.usuario.update({ where: { id }, data: { intentosFallidos: 0, bloqueadoHasta: null } });
  },
  guardarTotp: async (id, secreto, activo) => {
    await db.usuario.update({ where: { id }, data: { totpSecreto: secreto, totpActivo: activo } });
  },
});
