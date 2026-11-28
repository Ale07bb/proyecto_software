import { useLocation } from 'react-router-dom';
import { Building2, Wifi } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { useIdioma, type Idioma } from '@/i18n/IdiomaProvider';
import type es from '@/i18n/es.json';
import { LogoCodeNexus } from './LogoCodeNexus';

type Clave = keyof typeof es;

const MAPA_RUTAS: Record<string, Clave> = {
  '/': 'nav.inicio',
  '/catalogo': 'nav.catalogo',
  '/inventario': 'nav.inventario',
  '/alertas': 'nav.alertas',
  '/transferencias': 'nav.transferencias',
  '/compras': 'nav.compras',
  '/proveedores': 'nav.proveedores',
  '/reposicion': 'nav.reposicion',
  '/precios': 'nav.precios',
  '/ventas': 'nav.ventas',
  '/ventas/historial': 'nav.historial',
  '/contabilidad': 'nav.contabilidad',
  '/reportes': 'nav.reportes',
  '/notificaciones': 'nav.notificaciones',
  '/biometria': 'nav.biometria',
  '/respaldos': 'nav.respaldos',
  '/usuarios': 'nav.usuarios',
  '/bitacora': 'nav.bitacora',
};

export function TopHeader() {
  const { pathname } = useLocation();
  const { usuario } = useAuth();
  const { t, idioma, cambiarIdioma } = useIdioma();
  const claveNav: Clave = MAPA_RUTAS[pathname] ?? 'app.nombre';

  return (
    <header data-audit="top-header" className="sticky top-0 z-20 flex h-16 w-full max-w-full min-w-0 overflow-x-hidden items-center justify-between border-b border-border-clean bg-surface px-4 sm:px-6 whitespace-nowrap shadow-sm print:hidden">
      <div className="flex min-w-0 items-center gap-2 sm:gap-4">
        <div className="shrink-0"><LogoCodeNexus /></div>
        <nav aria-label="Migas de pan" className="hidden sm:flex min-w-0 items-center gap-1.5 text-xs text-slate-500 font-medium">
          <span className="shrink-0">SIGFAR</span>
          <span className="shrink-0">/</span>
          <span className="truncate text-slate-900 font-semibold">{t(claveNav)}</span>
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-4 text-xs font-medium">
        <div
          data-audit="pill-online"
          className="pill-online shrink-0 flex items-center gap-2 px-3 py-1 rounded-full border shadow-2xs"
          title={t('inicio.enLinea')}
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#34D399] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#059669]"></span>
          </span>
          <Wifi className="h-3.5 w-3.5 text-[#047857]" />
          <span className="text-[11px] font-bold text-[#047857] tracking-wider">ONLINE</span>
        </div>
        {usuario?.sucursalNombre && (
          <div className="hidden sm:flex shrink-0 items-center gap-1.5 text-slate-600 whitespace-nowrap">
            <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span>Sucursal: {usuario.sucursalNombre}</span>
          </div>
        )}
        <label className="flex shrink-0 items-center gap-1.5 text-slate-700">
          <span className="sr-only sm:not-sr-only">{t('idioma.etiqueta')}</span>
          <select
            value={idioma}
            onChange={(e) => cambiarIdioma(e.target.value as Idioma)}
            aria-label={t('idioma.etiqueta')}
            className="shrink-0 rounded border border-slate-300 bg-white px-2 py-1 text-slate-800 text-xs shadow-sm focus:border-cobalt focus:ring-1 focus:ring-cobalt"
          >
            <option value="es">Español</option>
            <option value="en">English</option>
          </select>
        </label>
      </div>
    </header>
  );
}
