import type { ReactNode } from 'react';

interface Variacion {
  valor: string;
  positivo?: boolean;
  neutral?: boolean;
}

interface Props {
  titulo: string;
  valor: string | number;
  subtexto?: string;
  icono?: ReactNode;
  variacion?: Variacion;
  colorBorde?: string;
}

function colorVariacion(v: Variacion): string {
  if (v.neutral) return 'text-slate-500';
  if (v.positivo) return 'text-emerald-600';
  return 'text-rose-600';
}

export function KpiCard({ titulo, valor, subtexto, icono, variacion, colorBorde }: Props) {
  return (
    <div className={`rounded-xl border border-border-clean bg-surface p-4 shadow-sm ${colorBorde ? `border-l-4 ${colorBorde}` : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">{titulo}</span>
        {icono && <div className="text-slate-400 shrink-0">{icono}</div>}
      </div>
      <div className="mt-2 flex flex-col gap-0.5">
        <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums whitespace-nowrap">{valor}</span>
        {variacion && (
          <span className={`text-xs font-semibold ${colorVariacion(variacion)} truncate`}>
            {variacion.valor}
          </span>
        )}
      </div>
      {subtexto && <p className="mt-1 text-xs text-slate-500">{subtexto}</p>}
    </div>
  );
}
