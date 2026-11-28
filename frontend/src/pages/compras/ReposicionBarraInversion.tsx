import { ShoppingCart } from 'lucide-react';
import type { Sugerencia } from '@/api/compras';
import { bolivianos } from '@/utils/formato';
import { cantidadDe, costoDe, type Ajuste } from './TablaSugerencias';

interface Props {
  sugerencias: Sugerencia[];
  excluidos: ReadonlySet<number>;
  ajustes: Readonly<Record<number, Ajuste>>;
  onGenerar?: () => void;
  puedeGestionar: boolean;
  textoBoton: string;
}

export function ReposicionBarraInversion({
  sugerencias,
  excluidos,
  ajustes,
  onGenerar,
  puedeGestionar,
  textoBoton,
}: Props) {
  const seleccionadas = sugerencias.filter((s) => !excluidos.has(s.medicamentoId));
  const totalInversion = seleccionadas.reduce((acc, s) => {
    const c = cantidadDe(s, ajustes[s.medicamentoId]);
    const p = costoDe(s, ajustes[s.medicamentoId]);
    return acc + c * p;
  }, 0);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border-clean bg-surface p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-primary-orange">
          <ShoppingCart className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Inversión Estimada de Reposición</p>
          <p className="text-lg font-bold text-slate-900 tabular-nums">
            {bolivianos(totalInversion)} Bs.
            <span className="ml-2 text-xs font-normal text-slate-500">
              ({seleccionadas.length} {seleccionadas.length === 1 ? 'producto' : 'productos'})
            </span>
          </p>
        </div>
      </div>
      {puedeGestionar && onGenerar && (
        <button
          type="button"
          onClick={onGenerar}
          className="h-11 rounded-lg bg-primary-orange px-6 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-orange"
        >
          {textoBoton}
        </button>
      )}
    </div>
  );
}
