import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { NavIcon } from './NavIcon';
import type { GrupoNav } from './nav-data';

interface Props {
  grupo: GrupoNav;
  tiene: (permiso: string) => boolean;
}

export function NavGroup({ grupo, tiene }: Props) {
  const { t } = useIdioma();
  const [abierto, setAbierto] = useState(true);
  const visibles = grupo.enlaces.filter((e) => !e.permiso || tiene(e.permiso));
  if (visibles.length === 0) return null;

  return (
    <div className="mb-1.5">
      <button
        type="button"
        onClick={() => setAbierto((prev) => !prev)}
        className="flex w-full items-center justify-between px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-white"
        aria-expanded={abierto}
      >
        <span>{grupo.titulo}</span>
        {abierto ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
      </button>
      {abierto && (
        <div className="mt-0.5 space-y-0.5">
          {visibles.map((e) => (
            <NavLink
              key={e.ruta}
              to={e.ruta}
              end={e.ruta === '/'}
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-[#F97316] bg-primary-orange text-white font-bold shadow-xs'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <NavIcon nombre={e.icono} />
              <span className="truncate">{t(e.texto)}</span>
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}
