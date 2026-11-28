import { useIdioma } from '@/i18n/IdiomaProvider';

interface Props {
  pestaña: string;
  alCambiar: (p: string) => void;
  salidas: number;
  transito: number;
  total: number;
}

export function TransferenciasTabs({ pestaña, alCambiar, salidas, transito, total }: Props) {
  const { t } = useIdioma();
  const tabs = [
    { id: 'SALIDAS', label: t('transf.tabSalidas'), conteo: salidas },
    { id: 'TRANSITO', label: t('transf.tabTransito'), conteo: transito },
    { id: 'TODAS', label: t('transf.tabHistorial'), conteo: total },
  ];

  return (
    <div className="flex border-b border-border-clean bg-surface px-4">
      {tabs.map((tItem) => {
        const activa = pestaña === tItem.id;
        return (
          <button
            key={tItem.id}
            type="button"
            onClick={() => alCambiar(tItem.id)}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
              activa
                ? 'border-primary-orange text-primary-orange'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span>{tItem.label}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                activa ? 'bg-orange-100 text-orange-800' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {tItem.conteo}
            </span>
          </button>
        );
      })}
    </div>
  );
}
