import { useIdioma } from '@/i18n/IdiomaProvider';

interface Props {
  totalRegulados: number;
  margenPromedio: number;
  bajoCostoCount: number;
}

export function PreciosFormulaHero({ totalRegulados, margenPromedio, bajoCostoCount }: Props) {
  const { t } = useIdioma();

  return (
    <div data-audit="hero-precios" className="rounded-xl border border-slate-700/70 bg-[#0F172A] p-4 text-white shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Regulación de Precios y Márgenes AGEMED
          </span>
          <div className="mt-1 flex items-center gap-2">
            <span className="inline-flex items-center rounded bg-slate-800 px-2.5 py-1 font-mono text-xs font-medium text-amber-300">
              {t('precios.formula')}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          <div className="rounded-lg bg-slate-800/60 px-3 py-2 text-center border border-slate-700/40">
            <p className="text-[11px] font-medium text-slate-400">Regulados</p>
            <p className="font-mono text-base font-bold tabular-nums text-white">{totalRegulados}</p>
          </div>
          <div className="rounded-lg bg-slate-800/60 px-3 py-2 text-center border border-slate-700/40">
            <p className="text-[11px] font-medium text-slate-400">Margen Prom.</p>
            <p className="font-mono text-base font-bold tabular-nums text-emerald-400">
              {Number.isFinite(margenPromedio) ? `${margenPromedio.toFixed(1)} %` : '0.0 %'}
            </p>
          </div>
          <div className="rounded-lg bg-slate-800/60 px-3 py-2 text-center border border-slate-700/40">
            <p className="text-[11px] font-medium text-slate-400">Venta a Pérdida</p>
            <p className={`font-mono text-base font-bold tabular-nums ${bajoCostoCount > 0 ? 'text-rose-400 font-extrabold' : 'text-slate-300'}`}>
              {bajoCostoCount}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
