import { useIdioma } from '@/i18n/IdiomaProvider';
import type { KpisConsolidados } from '@/api/reportes';

export function TarjetasKpis({ kpis }: { kpis: KpisConsolidados | null }) {
  const { t } = useIdioma();
  if (!kpis) return null;

  const items = [
    { label: t('reportes.kpiVentas'), val: `${kpis.ventasMes.toFixed(2)} Bs.`, bdr: 'border-l-blue-600' },
    { label: t('reportes.kpiMargen'), val: `${kpis.margenBrutoPorcentaje.toFixed(1)}%`, bdr: 'border-l-emerald-600' },
    { label: t('reportes.kpiInventario'), val: `${kpis.valorInventario.toFixed(2)} Bs.`, bdr: 'border-l-indigo-600' },
    { label: t('reportes.kpiVencidos'), val: `${kpis.unidadesVencidas} un.`, bdr: 'border-l-rose-600' },
    { label: t('reportes.kpiAlertas'), val: `${kpis.alertasActivas}`, bdr: 'border-l-amber-500' },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-5">
      {items.map((it) => (
        <div key={it.label} className={`rounded-xl border border-border-clean border-l-4 ${it.bdr} bg-surface p-3.5 shadow-sm`}>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{it.label}</p>
          <p className="mt-1.5 font-mono text-lg font-bold tabular-nums text-slate-900">{it.val}</p>
        </div>
      ))}
    </div>
  );
}
