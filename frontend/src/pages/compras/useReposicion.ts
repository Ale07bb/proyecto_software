import { consultarReposicion, listarProveedores } from '@/api/compras';
import { listarSucursales } from '@/api/sistema';
import { useDatos } from '@/hooks/useDatos';

/** Lo que necesita la pantalla de reposicion: las sugerencias de la sucursal elegida, los proveedores activos y las sucursales. */
export function useReposicion(sucursalId: number) {
  const sugerencias = useDatos(() => consultarReposicion(sucursalId || undefined), [sucursalId]);
  const proveedores = useDatos(() => listarProveedores(), []);
  const sucursales = useDatos(() => listarSucursales(), []);
  return {
    sugerencias,
    lista: sugerencias.datos ?? [],
    activos: (proveedores.datos ?? []).filter((p) => p.estado === 'ACTIVO'),
    sucursales: sucursales.datos ?? [],
  };
}
