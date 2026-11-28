import { useIdioma } from '@/i18n/IdiomaProvider';

export type TabReporte = 'ventas' | 'rotacion' | 'fiscal';

interface Props {
  tab: TabReporte;
  onCambiarTab: (tab: TabReporte) => void;
}

export function BarraPestanasReportes({ tab, onCambiarTab }: Props) {
  const { t } = useIdioma();

  const claseBoton = (activo: boolean) =>
    `h-11 px-5 text-sm font-semibold transition-colors border-b-2 flex items-center justify-center ${
      activo
        ? 'border-primary-orange text-slate-900 font-bold bg-white'
        : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
    }`;

  return (
    <div className="flex border-b border-border-clean bg-surface rounded-t-xl px-2 gap-1" role="tablist">
      <button
        type="button"
        role="button"
        aria-selected={tab === 'ventas'}
        onClick={() => onCambiarTab('ventas')}
        className={claseBoton(tab === 'ventas')}
      >
        {t('reportes.ventas')}
      </button>
      <button
        type="button"
        role="button"
        aria-selected={tab === 'rotacion'}
        onClick={() => onCambiarTab('rotacion')}
        className={claseBoton(tab === 'rotacion')}
      >
        {t('reportes.rotacion')}
      </button>
      <button
        type="button"
        role="button"
        aria-selected={tab === 'fiscal'}
        onClick={() => onCambiarTab('fiscal')}
        className={claseBoton(tab === 'fiscal')}
      >
        {t('reportes.fiscal')}
      </button>
    </div>
  );
}
