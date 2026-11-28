import { useIdioma } from '@/i18n/IdiomaProvider';
import type { ResultadoVerificacionBiometrica } from '@/api/biometria';

interface Props {
  resultado: ResultadoVerificacionBiometrica;
}

export function AlertaResultadoBiometria({ resultado }: Props) {
  const { t } = useIdioma();
  const esAutorizado = resultado.autorizado;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-xl border p-4.5 shadow-sm transition-all ${
        esAutorizado
          ? 'border-emerald-300 bg-emerald-50/90 text-emerald-950'
          : 'border-rose-300 bg-rose-50/90 text-rose-950'
      }`}
    >
      <div className="flex items-center gap-2.5 font-bold text-base">
        <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white ${esAutorizado ? 'bg-emerald-600' : 'bg-rose-600'}`}>
          {esAutorizado ? '✔' : '✖'}
        </span>
        <span className="tracking-wide">
          {esAutorizado ? t('biom.autorizado') : t('biom.denegado')}
        </span>
      </div>
      {resultado.motivo && (
        <p className="mt-1.5 pl-8 text-sm font-medium text-slate-700">
          {resultado.motivo}
        </p>
      )}
    </div>
  );
}
