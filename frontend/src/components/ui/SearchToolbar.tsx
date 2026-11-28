import { useEffect, useRef, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import { useIdioma } from '@/i18n/IdiomaProvider';

interface Props {
  valor: string;
  alCambiar: (valor: string) => void;
  placeholder?: string;
  filtros?: ReactNode;
}

export function SearchToolbar({ valor, alCambiar, placeholder, filtros }: Props) {
  const { t } = useIdioma();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function manejarTecla(e: KeyboardEvent) {
      if (e.key === 'F2') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', manejarTecla);
    return () => window.removeEventListener('keydown', manejarTecla);
  }, []);

  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative flex-1 max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          value={valor}
          onChange={(e) => alCambiar(e.target.value)}
          placeholder={placeholder ?? t('comun.buscar')}
          className="h-11 w-full rounded-lg border border-border-clean bg-surface pl-10 pr-12 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-cobalt focus:ring-1 focus:ring-cobalt focus:outline-none"
        />
        <kbd className="absolute right-3 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
          F2
        </kbd>
      </div>
      {filtros && <div className="flex flex-wrap items-center gap-2">{filtros}</div>}
    </div>
  );
}
