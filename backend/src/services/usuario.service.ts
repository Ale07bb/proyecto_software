import bcrypt from 'bcryptjs';
import type { CambiosUsuario, FiltroUsuario, UsuarioDTO, UsuarioRepository } from '../repositories/usuario.repository.js';
import type { RolRepository } from '../repositories/rol.repository.js';
import type { SucursalRepository } from '../repositories/sucursal.repository.js';
import type { BitacoraService } from './bitacora.service.js';
import type { Contexto } from '../shared/contexto.js';
import { ConflictError, NotFoundError } from '../shared/errors.js';

const COSTO_BCRYPT = 12;

export interface DatosNuevoUsuario {
  nombre: string;
  email: string;
  password: string;
  rolId: number;
  sucursalId: number;
}

export interface DatosActualizacion {
  nombre?: string;
  rolId?: number;
  sucursalId?: number;
  estado?: 'ACTIVO' | 'INACTIVO';
}

const publico = (u: UsuarioDTO): UsuarioDTO => ({
  id: u.id, nombre: u.nombre, email: u.email, estado: u.estado, sucursalId: u.sucursalId,
  sucursalNombre: u.sucursalNombre, rolId: u.rolId, rol: u.rol, permisos: u.permisos, totpActivo: u.totpActivo,
});

/** Gestion de usuarios (RF-18 y W04 4: usuarios y permisos por rol). Toda accion queda en la bitacora. */
export class UsuarioService {
  constructor(
    private readonly usuarios: UsuarioRepository,
    private readonly roles: RolRepository,
    private readonly sucursales: SucursalRepository,
    private readonly bitacora: BitacoraService,
  ) {}

  listar(filtro: FiltroUsuario): Promise<UsuarioDTO[]> {
    return this.usuarios.listar(filtro);
  }

  async obtener(id: number): Promise<UsuarioDTO> {
    const u = await this.usuarios.buscarPorId(id);
    if (!u) throw NotFoundError('Usuario');
    return publico(u);
  }

  async crear(datos: DatosNuevoUsuario, ctx: Contexto): Promise<UsuarioDTO> {
    const email = datos.email.toLowerCase();
    if (await this.usuarios.buscarPorEmail(email)) throw ConflictError('Ya existe un usuario con ese correo');
    await this.validarReferencias(datos.rolId, datos.sucursalId);
    const creado = await this.usuarios.crear({
      nombre: datos.nombre,
      email,
      passwordHash: await bcrypt.hash(datos.password, COSTO_BCRYPT),
      rolId: datos.rolId,
      sucursalId: datos.sucursalId,
    });
    await this.bitacora.registrar({
      ...ctx, accion: 'USUARIO_CREADO', entidad: 'USUARIO', entidadId: creado.id,
      detalle: { email, rol: creado.rol, sucursalId: creado.sucursalId },
    });
    return publico(creado);
  }

  async actualizar(id: number, datos: DatosActualizacion, ctx: Contexto): Promise<UsuarioDTO> {
    const antes = await this.usuarios.buscarPorId(id);
    if (!antes) throw NotFoundError('Usuario');
    if (id === ctx.usuarioId && (datos.estado === 'INACTIVO' || (datos.rolId && datos.rolId !== antes.rolId))) {
      // Evita que el administrador se quite el acceso a si mismo.
      throw ConflictError('No puede desactivarse ni cambiar su propio rol');
    }
    if (datos.rolId !== undefined || datos.sucursalId !== undefined) {
      await this.validarReferencias(datos.rolId ?? antes.rolId, datos.sucursalId ?? antes.sucursalId);
    }
    const cambios: CambiosUsuario = { ...datos };
    const despues = await this.usuarios.actualizar(id, cambios);
    await this.bitacora.registrar({
      ...ctx, accion: 'USUARIO_ACTUALIZADO', entidad: 'USUARIO', entidadId: id,
      detalle: {
        antes: { nombre: antes.nombre, rol: antes.rol, sucursalId: antes.sucursalId, estado: antes.estado },
        despues: { nombre: despues.nombre, rol: despues.rol, sucursalId: despues.sucursalId, estado: despues.estado },
      },
    });
    return publico(despues);
  }

  /** Restablece la clave (la politica de robustez ya se valido en la ruta). Tambien desbloquea la cuenta. */
  async restablecerClave(id: number, nueva: string, ctx: Contexto): Promise<void> {
    if (!(await this.usuarios.buscarPorId(id))) throw NotFoundError('Usuario');
    await this.usuarios.actualizar(id, { passwordHash: await bcrypt.hash(nueva, COSTO_BCRYPT) });
    await this.usuarios.registrarExito(id);
    await this.bitacora.registrar({ ...ctx, accion: 'USUARIO_CLAVE_RESTABLECIDA', entidad: 'USUARIO', entidadId: id });
  }

  private async validarReferencias(rolId: number, sucursalId: number): Promise<void> {
    if (!(await this.roles.buscarPorId(rolId))) throw NotFoundError('Rol');
    if (!(await this.sucursales.buscarPorId(sucursalId))) throw NotFoundError('Sucursal');
  }
}
