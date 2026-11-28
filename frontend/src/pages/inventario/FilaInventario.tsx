import type { ItemInventario } from '@/api/inventario';
import { Semaforo } from '@/components/Semaforo';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { LotesPanel } from './LotesPanel';

function EstadoItem({ item }: { item: ItemInventario }) {
  const { t } = useIdioma();
  if (item.bajoMinimo) {
    return <span className="font-semibold text-red-700">▲ {t('inventario.bajoMinimo')}</span>;
  }
  if (item.enReorden) {
    return <span className="font-semibold text-amber-700">● {t('inventario.enReorden')}</span>;
  }
  return <span>{t('inventario.normal')}</span>;
}

interface FilaProps {
  item: ItemInventario;
  abierta: boolean;
  alAlternar: () => void;
}

export function FilaInventario({ item, abierta, alAlternar }: FilaProps) {
  const { t } = useIdioma();
  return (
    <>
      <tr className="border-t border-slate-200">
        <td className="py-2.5 pr-3">
          <span className="font-medium text-slate-900">{item.medicamentoNombre}</span>
          <br />
          <span className="font-mono text-xs tabular-nums text-slate-500">{item.codigoBarras}</span>
        </td>
        <td className="pr-3 text-right font-medium tabular-nums">{item.stockDisponible}</td>
        <td className="pr-3 text-right tabular-nums">{item.stockBloqueado > 0 ? item.stockBloqueado : '—'}</td>
        <td className="pr-3 whitespace-nowrap">
          {item.proximoVencimiento ? (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="tabular-nums font-mono text-xs">{item.proximoVencimiento}</span>
              {item.semaforo && <Semaforo color={item.semaforo} />}
            </span>
          ) : ('—')}
        </td>
        <td className="pr-3"><EstadoItem item={item} /></td>
        <td className="text-right">
          <button type="button" aria-expanded={abierta} className="font-medium text-cobalt underline" onClick={alAlternar}>
            {abierta ? t('inventario.ocultarLotes') : `${t('inventario.verLotes')} (${item.lotes})`}
          </button>
        </td>
      </tr>
      {abierta && (
        <tr>
          <td colSpan={6} className="bg-slate-50 p-3">
            <LotesPanel medicamentoId={item.medicamentoId} sucursalId={item.sucursalId} />
          </td>
        </tr>
      )}
    </>
  );
}
