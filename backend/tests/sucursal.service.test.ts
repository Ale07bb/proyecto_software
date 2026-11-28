import { describe, expect, it, vi } from 'vitest';
import { SucursalService } from '../src/services/sucursal.service.js';
import type { SucursalRepository, SucursalDTO } from '../src/repositories/sucursal.repository.js';
import { AppError } from '../src/shared/errors.js';

const sucursal: SucursalDTO = { id: 1, nombre: 'Equipetrol', ciudad: 'Santa Cruz de la Sierra', direccion: 'Av. San Martin', telefono: '33000001', estado: 'ACTIVA' };

const repoFalso = (datos: SucursalDTO[] = [sucursal]): SucursalRepository => ({
  listar: vi.fn(async () => datos),
  buscarPorId: vi.fn(async (id) => datos.find((s) => s.id === id) ?? null),
});

describe('SucursalService', () => {
  it('lista las sucursales que entrega el repositorio', async () => {
    const repo = repoFalso();
    const service = new SucursalService(repo);
    expect(await service.listar({ ciudad: 'Sucre' })).toEqual([sucursal]);
    expect(repo.listar).toHaveBeenCalledWith({ ciudad: 'Sucre' });
  });

  it('obtiene una sucursal existente', async () => {
    expect(await new SucursalService(repoFalso()).obtener(1)).toEqual(sucursal);
  });

  it('lanza 404 si la sucursal no existe', async () => {
    await expect(new SucursalService(repoFalso([])).obtener(99)).rejects.toMatchObject({ status: 404, codigo: 'NO_ENCONTRADO' });
    await expect(new SucursalService(repoFalso([])).obtener(99)).rejects.toBeInstanceOf(AppError);
  });
});
