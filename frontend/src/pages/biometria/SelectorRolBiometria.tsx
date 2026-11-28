import { Fingerprint } from 'lucide-react';
import { useIdioma } from '@/i18n/IdiomaProvider';

interface Props {
  rol: string;
  verificando: boolean;
  onCambiarRol: (r: string) => void;
  onVerificar: () => void;
}

export function SelectorRolBiometria({ rol, verificando, onCambiarRol, onVerificar }: Props) {
  const { t } = useIdioma();
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
      <div className="flex-1 max-w-sm">
        <label htmlFor="rol-sim-select" className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
          Rol que solicita ingreso a bóveda
        </label>
        <select
          id="rol-sim-select"
          value={rol}
          onChange={(e) => onCambiarRol(e.target.value)}
          className="mt-1.5 h-11 w-full rounded-lg border border-border-clean bg-surface px-3 text-sm text-slate-900 focus:border-cobalt focus:ring-1 focus:ring-cobalt focus:outline-none"
        >
          <option value="ENCARGADO_BODEGA">ENCARGADO_BODEGA (Autorizado)</option>
          <option value="ADMINISTRADOR">ADMINISTRADOR (Autorizado)</option>
          <option value="AUXILIAR_FARMACIA">AUXILIAR_FARMACIA (Denegado)</option>
          <option value="CONTADOR">CONTADOR (Denegado)</option>
        </select>
      </div>
      <div>
        <button
          type="button"
          disabled={verificando}
          onClick={onVerificar}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary-orange px-5 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 disabled:opacity-50 transition-colors"
        >
          <Fingerprint className="h-4 w-4" aria-hidden="true" />
          <span>{verificando ? t('comun.cargando') : t('biom.simularHuella')}</span>
        </button>
      </div>
    </div>
  );
}
