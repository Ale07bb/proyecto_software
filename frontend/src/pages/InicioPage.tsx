import { Link } from 'react-router-dom';
import { listarSucursales, obtenerSalud } from '@/api/sistema';
import { useAuth } from '@/auth/AuthProvider';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { InicioQuickActions } from './inicio/InicioQuickActions';
import { InicioKpiGrid } from './inicio/InicioKpiGrid';
import { InicioSucursales } from './inicio/InicioSucursales';

function estadoServidor(cargando: boolean, datos: unknown, t: (k: 'inicio.enLinea' | 'inicio.cargando' | 'inicio.sinConexion') => string): string {
  if (datos) return t('inicio.enLinea');
  if (cargando) return t('inicio.cargando');
  return t('inicio.sinConexion');
}

export function InicioPage() {
  const { t } = useIdioma();
  const { usuario } = useAuth();
  const salud = useDatos(() => obtenerSalud(), []);
  const sucursales = useDatos(() => listarSucursales(), []);
  const estadoTexto = estadoServidor(salud.cargando, salud.datos, t);

  return (
    <div className="space-y-6">
      <PageHeader
        titulo={t('inicio.titulo')}
        subtitulo={`${t('inicio.bienvenida')}, ${(usuario?.nombre ?? 'Operador').replace(/\s*\(dev\)$/i, '')}.`}
        accion={
          <Link to="/inventario" className="inline-flex h-11 items-center justify-center rounded-lg bg-primary-orange px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-600">
            Registrar ingreso
          </Link>
        }
      />

      <div className="flex items-center justify-between rounded-lg border border-border-clean bg-surface px-4 py-2 text-xs shadow-2xs">
        <span id="estado-api" className="font-medium text-slate-600">
          {t('inicio.estadoApi')}: <strong className="font-bold text-emerald-700">{estadoTexto}</strong>
        </span>
        <span className="font-mono text-[11px] text-slate-400">SIGFAR Core API · Enlace Seguro</span>
      </div>

      <InicioQuickActions />
      <InicioKpiGrid />
      <InicioSucursales sucursales={sucursales.datos ?? []} />
    </div>
  );
}
