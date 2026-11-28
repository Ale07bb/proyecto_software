import type { Proveedor } from '@/api/compras';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useIdioma } from '@/i18n/IdiomaProvider';

interface FilaProps {
  p: Proveedor;
  puedeGestionar: boolean;
  alEditar: (p: Proveedor) => void;
  alCambiarEstado: (p: Proveedor) => void;
}

export function FilaProveedor({ p, puedeGestionar, alEditar, alCambiarEstado }: FilaProps) {
  const { t } = useIdioma();
  const activo = p.estado === 'ACTIVO';

  return (
    <tr className="border-t border-slate-200">
      <td className="py-3.5 pr-3 font-mono text-sm font-semibold tabular-nums text-slate-900">{p.nit}</td>
      <td className="pr-3 font-medium text-slate-800">{p.razonSocial}</td>
      <td className="pr-3 text-sm">
        <span className="font-medium text-slate-800">{p.contactoNombre}</span>
        <br />
        <span className="text-xs text-slate-500">{p.telefono} · {p.email}</span>
      </td>
      <td className="pr-3 whitespace-nowrap">
        <StatusBadge
          variante={activo ? 'optimo' : 'critico'}
          texto={activo ? t('proveedores.activo') : t('proveedores.inactivo')}
        />
      </td>
      {puedeGestionar && (
        <td className="space-x-3 whitespace-nowrap text-right">
          <button type="button" className="text-sm font-semibold text-cobalt underline hover:text-cobalt/80" onClick={() => alEditar(p)}>
            {t('usuarios.editar')}
          </button>
          <button
            type="button"
            className={activo ? 'text-sm font-semibold text-rose-600 underline hover:text-rose-700' : 'text-sm font-semibold text-slate-600 underline hover:text-slate-800'}
            onClick={() => alCambiarEstado(p)}
          >
            {activo ? t('proveedores.baja') : t('proveedores.reactivar')}
          </button>
        </td>
      )}
    </tr>
  );
}
