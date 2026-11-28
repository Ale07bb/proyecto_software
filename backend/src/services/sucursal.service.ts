import type { FiltroSucursal, SucursalDTO, SucursalRepository } from '../repositories/sucursal.repository.js';
import { NotFoundError } from '../shared/errors.js';

/** Capa de negocio: reglas y decisiones. No conoce HTTP ni Prisma. */
export class SucursalService {
  constructor(private readonly repo: SucursalRepository) {}

  listar(filtro: FiltroSucursal = {}): Promise<SucursalDTO[]> {
    return this.repo.listar(filtro);
  }

  async obtener(id: number): Promise<SucursalDTO> {
    const sucursal = await this.repo.buscarPorId(id);
    if (!sucursal) throw NotFoundError('Sucursal');
    return sucursal;
  }
}
