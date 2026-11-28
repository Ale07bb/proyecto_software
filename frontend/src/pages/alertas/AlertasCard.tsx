import type { Alerta } from '@/api/inventario';
import { useIdioma } from '@/i18n/IdiomaProvider';

const ESTILO_NIVEL = {
  ROJO: 'border-l-rose-600 bg-rose-50/50',
  AMARILLO: 'border-l-amber-500 bg-amber-50/50',
} as const;

const MARCA_NIVEL = { ROJO: '▲', AMARILLO: '●' } as const;

interface Props {
  alerta: Alerta;
  puedeAtender: boolean;
  alAtender: (a: Alerta) => void;
}

export function AlertasCard({ alerta, puedeAtender, alAtender }: Props) {
  const { t } = useIdioma();

  return (
    <li
      className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-clean border-l-4 p-4 shadow-sm transition-all hover:shadow-md ${ESTILO_NIVEL[alerta.nivel]}`}
    >
      <div className="space-y-1">
        <p className="font-semibold text-slate-900">
          <span aria-hidden="true" className={alerta.nivel === 'ROJO' ? 'text-rose-600' : 'text-amber-600'}>
            {MARCA_NIVEL[alerta.nivel]}{' '}
          </span>
          {alerta.mensaje}
        </p>
        <p className="text-xs text-slate-500">
          <span className="font-medium text-slate-700">{alerta.sucursalNombre}</span>
          {' · '}
          <span className="tabular-nums">{new Date(alerta.creadaEn).toLocaleString()}</span>
        </p>
      </div>
      {puedeAtender && (
        <button
          type="button"
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
          onClick={() => alAtender(alerta)}
        >
          {t('alertas.atender')}
        </button>
      )}
    </li>
  );
}
