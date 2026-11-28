import type { Sugerencia } from '@/api/compras';
import { useIdioma } from '@/i18n/IdiomaProvider';

export interface Ajuste {
  cantidad?: number;
  costo?: number;
}

export const cantidadDe = (s: Sugerencia, a?: Ajuste): number => a?.cantidad ?? s.cantidadSugerida;
export const costoDe = (s: Sugerencia, a?: Ajuste): number => a?.costo ?? s.costoReferencia ?? 0;

interface FilaProps {
  s: Sugerencia;
  incluida: boolean;
  ajuste?: Ajuste;
  puedeGestionar: boolean;
  alIncluir: (incluir: boolean) => void;
  alAjustar: (cambios: Ajuste) => void;
}

export function FilaSugerencia({ s, incluida, ajuste, puedeGestionar, alIncluir, alAjustar }: FilaProps) {
  const { t } = useIdioma();
  const esCritica = s.urgencia === 'CRITICA';

  return (
    <tr className="border-t border-slate-200">
      {puedeGestionar && (
        <td className="py-3.5 pr-2">
          <input
            type="checkbox"
            aria-label={`${t('reposicion.incluir')} ${s.medicamentoNombre}`}
            checked={incluida}
            onChange={(e) => alIncluir(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-primary-orange focus:ring-primary-orange"
          />
        </td>
      )}
      <td className="pr-3">
        <span className="font-semibold text-slate-900">{s.medicamentoNombre}</span>
        <br />
        <span className="text-xs text-slate-500">
          {t('reposicion.ultimoProveedor')}: {s.proveedorSugeridoNombre ?? '—'}
        </span>
      </td>
      <td className="pr-3 text-right font-medium tabular-nums">{s.stockDisponible}</td>
      <td className="pr-3 text-right tabular-nums text-slate-600">{s.stockMinimo} / {s.puntoReorden}</td>
      <td className="pr-3 text-right tabular-nums text-slate-600">{s.enCamino}</td>
      <td className="pr-3">
        <span className={`inline-flex items-center gap-1 font-semibold ${esCritica ? 'text-red-700' : 'text-amber-700'}`}>
          <span aria-hidden="true">{esCritica ? '▲' : '●'}</span>
          <span>{t(`reposicion.urgencia.${s.urgencia}` as 'reposicion.urgencia.CRITICA')}</span>
        </span>
      </td>
      <td className="pr-3">
        <input
          className="h-9 w-20 rounded-md border border-border-clean bg-white px-2 text-right text-sm tabular-nums focus:border-cobalt focus:outline-none"
          type="number"
          min="1"
          disabled={!puedeGestionar}
          aria-label={`${t('reposicion.sugerido')} ${s.medicamentoNombre}`}
          value={cantidadDe(s, ajuste)}
          onChange={(e) => alAjustar({ cantidad: Number(e.target.value) })}
        />
      </td>
      {puedeGestionar && (
        <td>
          <input
            className="h-9 w-24 rounded-md border border-border-clean bg-white px-2 text-right text-sm tabular-nums focus:border-cobalt focus:outline-none"
            type="number"
            min="0.01"
            step="0.01"
            aria-label={`${t('compras.costo')} ${s.medicamentoNombre}`}
            value={costoDe(s, ajuste)}
            onChange={(e) => alAjustar({ costo: Number(e.target.value) })}
          />
        </td>
      )}
    </tr>
  );
}
