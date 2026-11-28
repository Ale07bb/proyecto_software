import { useState } from 'react';
import type { PrecioMedicamento } from '@/api/compras';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos, porcentaje } from '@/utils/formato';

interface Props {
  precio: PrecioMedicamento;
  puedeGestionar: boolean;
  alGuardar: (medicamentoId: number, nuevo: number) => Promise<void>;
}

function MargenIndicador({ precio }: { precio: PrecioMedicamento }) {
  const { t } = useIdioma();
  if (precio.margen === null) return <span className="text-slate-500">{t('precios.sinCosto')}</span>;
  if (precio.bajoCosto) {
    return <span className="font-semibold text-rose-700">▲ {porcentaje(precio.margen)} · {t('precios.bajoCosto')}</span>;
  }
  return <span className="font-medium text-slate-800">{porcentaje(precio.margen)}</span>;
}

export function FilaPrecio({ precio, puedeGestionar, alGuardar }: Props) {
  const { t } = useIdioma();
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(precio.precioVentaBase);

  const guardar = async () => {
    await alGuardar(precio.medicamentoId, valor);
    setEditando(false);
  };

  return (
    <tr className="h-14 border-t border-border-clean hover:bg-slate-50/60 transition-colors">
      <td className="py-3 pr-4 pl-4 text-left">
        <span className="font-semibold text-slate-900">{precio.nombreComercial}</span>
        <span className="block font-mono text-xs text-slate-500 tabular-nums">{precio.codigoBarras}</span>
      </td>
      <td className="pr-4 text-right font-mono text-sm tabular-nums text-slate-700">
        {bolivianos(precio.costoReferencia)}
      </td>
      <td className="pr-4 text-right font-mono text-sm tabular-nums font-semibold text-slate-900">
        {editando ? (
          <input
            className="w-28 rounded border border-slate-300 px-2 py-1 text-right font-mono text-sm focus:border-primary-orange focus:outline-none"
            type="number"
            min="0.01"
            step="0.01"
            aria-label={`${t('precios.precio')} ${precio.nombreComercial}`}
            value={valor}
            onChange={(e) => setValor(Number(e.target.value))}
          />
        ) : (
          bolivianos(precio.precioVentaBase)
        )}
      </td>
      <td className="pr-4 text-right text-sm">
        <MargenIndicador precio={precio} />
      </td>
      {puedeGestionar && (
        <td className="space-x-2 whitespace-nowrap pr-4 text-right">
          {editando ? (
            <>
              <button type="button" className="text-sm font-semibold text-primary-orange hover:underline" onClick={() => void guardar()}>{t('comun.guardar')}</button>
              <button type="button" className="text-sm font-medium text-slate-500 hover:underline" onClick={() => setEditando(false)}>{t('comun.cancelar')}</button>
            </>
          ) : (
            <button type="button" className="rounded-lg border border-border-clean bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300" onClick={() => setEditando(true)}>{t('precios.cambiar')}</button>
          )}
        </td>
      )}
    </tr>
  );
}
