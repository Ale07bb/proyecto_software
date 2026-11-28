import { useState } from 'react';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { useDatos } from '@/hooks/useDatos';
import { PageHeader } from '@/components/ui/PageHeader';
import { apiNotificaciones, type NotificacionItem } from '@/api/notificaciones';
import { Aviso, type MensajeAviso } from '@/components/Aviso';
import { FormularioNotificacion } from './notificaciones/FormularioNotificacion';
import { TablaNotificaciones } from './notificaciones/TablaNotificaciones';

function PasarelasInfo() {
  return (
    <div data-audit="panel-canales-w04" className="rounded-xl border border-slate-700/60 bg-[#0F172A] p-5 text-white shadow-sm space-y-3">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
        Estado de Canales y Pasarelas (W04)
      </h3>
      <div className="space-y-2 text-xs text-slate-300">
        <div className="flex items-center justify-between border-b border-slate-700/60 pb-2">
          <span>EMAIL (SMTP / TLS 587)</span>
          <span className="font-semibold text-emerald-400">● Operativo</span>
        </div>
        <div className="flex items-center justify-between border-b border-slate-700/60 pb-2">
          <span>SMS (Adaptador Simulado)</span>
          <span className="font-semibold text-amber-300">● Simulado</span>
        </div>
        <div className="flex items-center justify-between">
          <span>PUSH Web (Firebase FCM)</span>
          <span className="font-semibold text-amber-300">● Simulado</span>
        </div>
      </div>
      <p className="text-[11px] text-slate-400 pt-1">
        Cumplimiento normativo farmacéutico: todo despacho crítico queda registrado con marca de tiempo inmutable.
      </p>
    </div>
  );
}

export function NotificacionesPage() {
  const { t } = useIdioma();
  const [mensaje, setMensaje] = useState<MensajeAviso | null>(null);
  const { datos: lista, recargar, cargando } = useDatos(() => apiNotificaciones.listar(), []);

  return (
    <div className="space-y-6">
      <PageHeader titulo={t('notif.titulo')} subtitulo={t('notif.subtitulo')} />
      <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-4 text-sm text-blue-950 font-medium">
        ℹ {t('notif.simuladoAviso')}
      </div>
      <Aviso mensaje={mensaje} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <FormularioNotificacion onEnviado={recargar} onExito={() => setMensaje({ tipo: 'ok', texto: 'Notificación despachada con éxito' })} />
        </div>
        <div className="lg:col-span-5">
          <PasarelasInfo />
        </div>
      </div>
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">{t('notif.historial')}</h2>
        <TablaNotificaciones lista={(lista as NotificacionItem[]) ?? []} cargando={cargando} />
      </div>
    </div>
  );
}
