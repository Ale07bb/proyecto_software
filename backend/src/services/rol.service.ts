import type { RolDTO, RolRepository } from '../repositories/rol.repository.js';
import type { BitacoraService } from './bitacora.service.js';
import type { Contexto } from '../shared/contexto.js';
import { ConflictError, NotFoundError } from '../shared/errors.js';
import type { Permiso } from '../shared/permisos.js';

export class RolService {
  constructor(
    private readonly roles: RolRepository,
    private readonly bitacora: BitacoraService,
  ) {}

  listar(): Promise<RolDTO[]> {
    return this.roles.listar();
  }

  async actualizarPermisos(id: number, permisos: Permiso[], ctx: Contexto): Promise<RolDTO> {
    const antes = await this.roles.buscarPorId(id);
    if (!antes) throw NotFoundError('Rol');
    // El rol ADMINISTRADOR conserva todos los permisos: asi nadie puede dejar el sistema sin administracion.
    if (antes.nombre === 'ADMINISTRADOR') throw ConflictError('El rol ADMINISTRADOR no se puede modificar');
    const unicos = [...new Set(permisos)];
    const despues = await this.roles.actualizarPermisos(id, unicos);
    await this.bitacora.registrar({
      ...ctx, accion: 'ROL_PERMISOS_ACTUALIZADOS', entidad: 'ROL', entidadId: id,
      detalle: { rol: antes.nombre, antes: antes.permisos, despues: despues.permisos },
    });
    return despues;
  }
}
