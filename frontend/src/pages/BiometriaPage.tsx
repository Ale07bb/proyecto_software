import { ShieldAlert } from 'lucide-react';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { useDatos } from '@/hooks/useDatos';
import { PageHeader } from '@/components/ui/PageHeader';
import { apiBiometria, type AccesoBiometricoItem } from '@/api/biometria';
import { SimuladorBiometria } from './biometria/SimuladorBiometria';
import { TablaAccesosBiometricos } from './biometria/TablaAccesosBiometricos';

export function BiometriaPage() {
  const { t } = useIdioma();
  const { datos: accesos, recargar, cargando } = useDatos(() => apiBiometria.accesos(), []);

  return (
    <div className="space-y-6">
      <PageHeader titulo={t('biom.titulo')} subtitulo={t('biom.subtitulo')} />

      <div className="rounded-xl border border-slate-700/60 bg-[#0F172A] p-4 text-white shadow-sm flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
            Regulación Sanitaria AGEMED / Ley 1008
          </h3>
          <p className="mt-1 text-sm text-slate-200">
            {t('biom.avisoPsicotropicos')}
          </p>
        </div>
      </div>

      <SimuladorBiometria onVerificado={recargar} />

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">{t('biom.historial')}</h2>
        <TablaAccesosBiometricos
          accesos={(accesos as AccesoBiometricoItem[]) ?? []}
          cargando={cargando}
        />
      </div>
    </div>
  );
}
