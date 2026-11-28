import type { OrdenCompra } from '@/api/compras';
import type { MensajeAviso } from '@/components/Aviso';
import { StatusBadge, type VarianteBadge } from '@/components/ui/StatusBadge';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos } from '@/utils/formato';
import { DetalleOrden } from './DetalleOrden';

interface FilaProps {
  orden: OrdenCompra;
  abierta: boolean;
  alAlternar: () => void;
  alCambiar: (mensaje: MensajeAviso) => void;
}

function resolverVarianteOrden(estado: string): VarianteBadge {
  if (estado === 'RECIBIDA') return 'optimo';
  if (estado === 'CANCELADA') return 'critico';
  return 'preventivo';
}

export function FilaOrden({ orden, abierta, alAlternar, alCambiar }: FilaProps) {
  const { t } = useIdioma();

  return (
    <>
      <tr className="border-t border-slate-200">
        <td className="py-3.5 pr-3 font-mono text-sm font-semibold tabular-nums text-slate-900">{orden.numero}</td>
        <td className="pr-3 font-medium text-slate-800">{orden.proveedorNombre}</td>
        <td className="pr-3 text-slate-600">{orden.sucursalNombre}</td>
        <td className="pr-3 whitespace-nowrap">
          <StatusBadge
            variante={resolverVarianteOrden(orden.estado)}
            texto={t(`compras.estado.${orden.estado}` as 'compras.estado.PENDIENTE')}
          />
        </td>
        <td className="pr-3 text-right font-medium tabular-nums text-slate-900">{bolivianos(orden.total)}</td>
        <td className="text-right">
          <button
            type="button"
            aria-expanded={abierta}
            className="text-sm font-semibold text-cobalt underline hover:text-cobalt/80"
            onClick={alAlternar}
          >
            {abierta ? t('compras.ocultar') : t('compras.detalle')}
          </button>
        </td>
      </tr>
      {abierta && (
        <tr>
          <td colSpan={6} className="bg-slate-50/70 p-4 border-b border-border-clean">
            <DetalleOrden orden={orden} alCambiar={alCambiar} />
          </td>
        </tr>
      )}
    </>
  );
}
