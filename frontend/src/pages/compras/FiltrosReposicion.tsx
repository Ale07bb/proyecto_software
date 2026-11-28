import type { Proveedor } from '@/api/compras';
import type { Sucursal } from '@/api/sistema';
import { useIdioma } from '@/i18n/IdiomaProvider';

interface Props {
  sucursales: Sucursal[];
  sucursalId: number;
  elegirSucursal: boolean;
  proveedores: Proveedor[];
  proveedorId: number;
  elegirProveedor: boolean;
  alCambiarSucursal: (id: number) => void;
  alCambiarProveedor: (id: number) => void;
}

export function FiltrosReposicion(p: Props) {
  const { t } = useIdioma();

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border-clean bg-surface p-3.5 shadow-xs">
      {p.elegirSucursal && (
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <span>{t('comun.sucursal')}</span>
          <select
            value={p.sucursalId}
            onChange={(e) => p.alCambiarSucursal(Number(e.target.value))}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm focus:border-cobalt focus:outline-none"
          >
            {p.sucursales.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </select>
        </label>
      )}
      {p.elegirProveedor && (
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <span>{t('compras.proveedor')}</span>
          <select
            value={p.proveedorId}
            onChange={(e) => p.alCambiarProveedor(Number(e.target.value))}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm focus:border-cobalt focus:outline-none"
          >
            {p.proveedores.map((x) => <option key={x.id} value={x.id}>{x.razonSocial}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}
