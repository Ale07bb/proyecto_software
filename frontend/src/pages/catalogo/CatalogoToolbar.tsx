import { useIdioma } from '@/i18n/IdiomaProvider';
import { SearchToolbar } from '@/components/ui/SearchToolbar';

interface Props {
  texto: string;
  alCambiar: (v: string) => void;
  alBuscar?: () => void;
}

export function CatalogoToolbar({ texto, alCambiar }: Props) {
  const { t } = useIdioma();

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-xl flex-1">
        <SearchToolbar
          valor={texto}
          alCambiar={alCambiar}
          placeholder={t('catalogo.buscar')}
        />
      </div>
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        <span>Catálogo Oficial AGEMED</span>
      </div>
    </div>
  );
}
