import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { useIdioma } from '@/i18n/IdiomaProvider';

/** Exige sesion y, opcionalmente, un permiso. El servidor igual valida cada peticion: esto solo mejora la experiencia. */
export function RutaProtegida({ permiso }: { permiso?: string }) {
  const { usuario, cargando, tiene } = useAuth();
  const { t } = useIdioma();
  const ubicacion = useLocation();

  if (cargando) return <p className="p-6">{t('inicio.cargando')}</p>;
  if (!usuario) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />;
  if (permiso && !tiene(permiso)) {
    return (
      <div role="alert" className="rounded bg-white p-6 shadow">
        <h1 className="text-xl font-bold">{t('error.sinPermiso')}</h1>
        <p className="text-slate-600">{t('error.sinPermisoDetalle')}</p>
      </div>
    );
  }
  return <Outlet />;
}
