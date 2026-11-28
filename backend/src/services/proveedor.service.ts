import type { CambiosProveedor, FiltroProveedor, NuevoProveedor, ProveedorDTO, ProveedorRepository } from '../repositories/proveedor.repository.js';
import type { BitacoraService } from './bitacora.service.js';
import type { Contexto } from '../shared/contexto.js';
import { ConflictError, NotFoundError } from '../shared/errors.js';

export interface DependenciasProveedor {
  proveedores: ProveedorRepository;
  bitacora: BitacoraService;
}

/** Proveedores (RF-11): NIT obligatorio y unico. Toda alta, cambio o baja queda en la bitacora. */
export class ProveedorService {
  private readonly d: DependenciasProveedor;

  constructor(deps: DependenciasProveedor) {
    this.d = deps;
  }

  listar(filtro: FiltroProveedor): Promise<ProveedorDTO[]> {
    return this.d.proveedores.listar(filtro);
  }

  async obtener(id: number): Promise<ProveedorDTO> {
    const p = await this.d.proveedores.buscarPorId(id);
    if (!p) throw NotFoundError('Proveedor');
    return p;
  }

  async crear(datos: NuevoProveedor, ctx: Contexto): Promise<ProveedorDTO> {
    if (await this.d.proveedores.buscarPorNit(datos.nit)) throw ConflictError('Ya existe un proveedor con ese NIT');
    const creado = await this.d.proveedores.crear(datos);
    await this.d.bitacora.registrar({
      ...ctx, accion: 'PROVEEDOR_CREADO', entidad: 'PROVEEDOR', entidadId: creado.id,
      detalle: { nit: creado.nit, razonSocial: creado.razonSocial },
    });
    return creado;
  }

  async actualizar(id: number, cambios: CambiosProveedor, ctx: Contexto): Promise<ProveedorDTO> {
    const antes = await this.obtener(id);
    if (cambios.estado === 'INACTIVO' && antes.estado !== 'INACTIVO') await this.exigirSinOrdenesAbiertas(id);
    const despues = await this.d.proveedores.actualizar(id, cambios);
    await this.d.bitacora.registrar({
      ...ctx, accion: 'PROVEEDOR_ACTUALIZADO', entidad: 'PROVEEDOR', entidadId: id,
      detalle: { antes: valoresPrevios(antes, cambios), despues: cambios },
    });
    return despues;
  }

  /** Un proveedor con mercaderia por llegar no se puede dar de baja: primero se recibe o se cancela la orden. */
  private async exigirSinOrdenesAbiertas(id: number): Promise<void> {
    const abiertas = await this.d.proveedores.ordenesAbiertas(id);
    if (abiertas > 0) throw ConflictError(`No se puede dar de baja: tiene ${abiertas} orden(es) de compra abierta(s)`);
  }
}

const valoresPrevios = (antes: ProveedorDTO, cambios: CambiosProveedor): Record<string, unknown> =>
  Object.fromEntries(Object.keys(cambios).map((campo) => [campo, antes[campo as keyof ProveedorDTO]]));
