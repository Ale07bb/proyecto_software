import { useState } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { GRUPOS_NAV } from './nav-data';
import { NavGroup } from './NavGroup';
import { UserSidebarFooter } from './UserSidebarFooter';

export function SidebarBodega() {
  const { tiene } = useAuth();
  const { t } = useIdioma();
  const [colapsado, setColapsado] = useState(false);

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-30 flex flex-col bg-[#0F172A] bg-sidebar-navy text-white transition-all duration-200 print:hidden ${
        colapsado ? 'w-16' : 'w-64'
      }`}
      aria-label="Navegación principal"
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-3.5">
        {!colapsado && (
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/codenexus-oficial.jpg"
              alt="CodeNexus"
              width={32}
              height={32}
              className="h-8 w-8 rounded-lg object-cover shrink-0 ring-1 ring-white/10"
            />
            <div className="min-w-0">
              <span className="block text-sm font-bold tracking-wide text-white">{t('app.nombre')}</span>
              <span className="block truncate text-[11px] font-semibold text-orange-400">FARMACORP · Bodega</span>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setColapsado((p) => !p)}
          className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          aria-label={colapsado ? 'Expandir menú lateral' : 'Colapsar menú lateral'}
        >
          {colapsado ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-2" aria-label="Menú principal">
        {GRUPOS_NAV.map((g) => (
          <NavGroup key={g.id} grupo={g} tiene={tiene} />
        ))}
      </nav>

      <UserSidebarFooter />
    </aside>
  );
}
