import { useEffect, useRef } from 'react';
import { Search } from 'lucide-react';
import type { Sucursal } from '@/api/sistema';
import { useIdioma } from '@/i18n/IdiomaProvider';

export function BotonRecibir({ alRecibir }: { alRecibir: () => void }) {
  const { t } = useIdioma();
  return (
    <button
      type="button"
      className="inline-flex h-11 items-center justify-center rounded-lg bg-primary-orange px-5 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-orange"
      onClick={alRecibir}
    >
      {t('inventario.recibir')}
    </button>
  );
}

interface ToolbarProps {
  sucursales: Sucursal[];
  sucursalId: number;
  texto: string;
  elegirSucursal: boolean;
  alCambiarSucursal: (id: number) => void;
  alCambiarTexto: (texto: string) => void;
}

export function InventarioToolbar({
  sucursales,
  sucursalId,
  texto,
  elegirSucursal,
  alCambiarSucursal,
  alCambiarTexto,
}: ToolbarProps) {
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
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border-clean bg-surface p-3">
      {elegirSucursal && (
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <span>{t('comun.sucursal')}</span>
          <select
            value={sucursalId}
            onChange={(e) => alCambiarSucursal(Number(e.target.value))}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm focus:border-cobalt focus:outline-none"
          >
            <option value={0}>{t('comun.todas')}</option>
            {sucursales.map((s) => (
              <option key={s.id} value={s.id}>{s.nombre}</option>
            ))}
          </select>
        </label>
      )}
      <div className="relative min-w-[240px] flex-1">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
        <label className="sr-only" htmlFor="inv-search">{t('inventario.buscar')}</label>
        <input
          ref={inputRef}
          id="inv-search"
          value={texto}
          onChange={(e) => alCambiarTexto(e.target.value)}
          placeholder={t('inventario.buscar')}
          className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder-slate-400 shadow-sm focus:border-cobalt focus:outline-none"
        />
      </div>
    </div>
  );
}
