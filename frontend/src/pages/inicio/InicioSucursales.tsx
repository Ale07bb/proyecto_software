import { Building2, MapPin } from 'lucide-react';
import type { Sucursal } from '@/api/sistema';
import { useIdioma } from '@/i18n/IdiomaProvider';

export function InicioSucursales({ sucursales }: { sucursales: Sucursal[] }) {
  const { t } = useIdioma();

  return (
    <section aria-labelledby="sucursales-titulo" className="rounded-xl border border-border-clean bg-surface p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="sucursales-titulo" className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {t('inicio.sucursales')}
        </h2>
        <span className="text-xs font-medium text-slate-500">{sucursales.length} sucursales activas</span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sucursales.map((s) => (
          <div key={s.id} className="flex items-start gap-3 rounded-lg border border-border-clean p-3 transition-colors hover:border-slate-300">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-sm text-slate-900">{s.nombre}</p>
              <p className="flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                <span>{s.ciudad}</span>
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
