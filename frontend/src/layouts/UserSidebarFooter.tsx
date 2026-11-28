import { LogOut, User } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { useIdioma } from '@/i18n/IdiomaProvider';

const NOMBRES_ROLES: Record<string, string> = {
  ENCARGADO_BODEGA: 'Encargado de Bodega',
  ADMINISTRADOR: 'Administrador General',
  AUXILIAR_FARMACIA: 'Auxiliar de Farmacia',
  CONTADOR: 'Contador General',
  RESP_COMPRAS: 'Resp. de Compras',
  ADMIN_SUCURSAL: 'Admin de Sucursal',
  CAJERO: 'Cajero Mostrador',
};

export function UserSidebarFooter() {
  const { usuario, salir } = useAuth();
  const { t } = useIdioma();
  if (!usuario) return null;

  const rolLegible = NOMBRES_ROLES[usuario.rol] ?? usuario.rol;
  const nombreLimpio = usuario.nombre.replace(/\s*\(dev\)$/i, '');

  return (
    <div className="border-t border-white/10 p-2.5 bg-black/20">
      <div className="flex items-center gap-2 rounded-lg bg-white/10 p-2 border border-white/10">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800 text-white border border-white/20">
          <User className="h-3.5 w-3.5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold text-white tracking-wide">{nombreLimpio}</p>
          <p className="truncate text-[10px] font-medium text-slate-300">{rolLegible}</p>
        </div>
      </div>
      <button
        type="button"
        data-testid="boton-cerrar-sesion"
        onClick={() => void salir()}
        className="mt-2 flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#BA1A1A] bg-danger-crimson px-3 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#93000A] focus:outline-none focus:ring-2 focus:ring-white/50"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t('nav.salir')}</span>
      </button>
    </div>
  );
}
