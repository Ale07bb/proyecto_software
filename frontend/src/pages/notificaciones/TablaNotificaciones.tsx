import { useIdioma } from '@/i18n/IdiomaProvider';
import type { NotificacionItem } from '@/api/notificaciones';
import { DataTableShell } from '@/components/ui/DataTableShell';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface Props {
  lista: NotificacionItem[];
  cargando: boolean;
}

export function TablaNotificaciones({ lista, cargando }: Props) {
  const { t } = useIdioma();

  if (cargando) {
    return <p role="status" className="py-6 text-center text-sm text-slate-500">{t('comun.cargando')}</p>;
  }

  if (lista.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-500">No hay notificaciones registradas</p>;
  }

  return (
    <DataTableShell>
      <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase text-slate-700">
        <tr>
          <th scope="col" className="px-4 py-3.5 text-left">{t('notif.canal')}</th>
          <th scope="col" className="px-4 py-3.5 text-left">{t('notif.destino')}</th>
          <th scope="col" className="px-4 py-3.5 text-left">{t('notif.asunto')}</th>
          <th scope="col" className="px-4 py-3.5 text-center">Estado</th>
          <th scope="col" className="px-4 py-3.5 text-right">Fecha</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border-clean bg-white">
        {lista.map((n) => (
          <tr key={n.id} className="h-14 hover:bg-slate-50/60 transition-colors">
            <td className="px-4 py-3 font-semibold text-xs text-slate-700">{n.canal}</td>
            <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-900">{n.destino}</td>
            <td className="px-4 py-3 text-sm font-medium text-slate-900">{n.asunto}</td>
            <td className="px-4 py-3 text-center">
              <StatusBadge
                variante={n.estado === 'ENVIADO' ? 'optimo' : 'info'}
                texto={n.estado}
              />
            </td>
            <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500">
              {n.creadaEn.slice(0, 16).replace('T', ' ')}
            </td>
          </tr>
        ))}
      </tbody>
    </DataTableShell>
  );
}
