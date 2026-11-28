import { useIdioma } from '@/i18n/IdiomaProvider';
import type { AccesoBiometricoItem } from '@/api/biometria';
import { DataTableShell } from '@/components/ui/DataTableShell';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface Props {
  accesos: AccesoBiometricoItem[];
  cargando: boolean;
}

export function TablaAccesosBiometricos({ accesos, cargando }: Props) {
  const { t } = useIdioma();

  if (cargando) {
    return <p role="status" className="py-6 text-center text-sm text-slate-500">{t('comun.cargando')}</p>;
  }

  if (accesos.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-500">No hay registros de acceso biométrico</p>;
  }

  return (
    <DataTableShell>
      <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase text-slate-700">
        <tr>
          <th scope="col" className="px-4 py-3.5 text-left">{t('biom.usuario')}</th>
          <th scope="col" className="px-4 py-3.5 text-left">Rol</th>
          <th scope="col" className="px-4 py-3.5 text-left">{t('biom.sucursal')}</th>
          <th scope="col" className="px-4 py-3.5 text-left">{t('biom.operacion')}</th>
          <th scope="col" className="px-4 py-3.5 text-center">{t('biom.resultado')}</th>
          <th scope="col" className="px-4 py-3.5 text-right">Fecha y Registro</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border-clean bg-white">
        {accesos.map((a) => (
          <tr key={a.id} className="h-14 hover:bg-slate-50/60 transition-colors">
            <td className="px-4 py-3 text-sm font-semibold text-slate-900">{a.usuarioNombre ?? `Usuario #${a.usuarioId}`}</td>
            <td className="px-4 py-3 font-mono text-xs text-slate-600">{a.rolNombre ?? 'N/D'}</td>
            <td className="px-4 py-3 text-sm text-slate-700">{a.sucursalNombre ?? `Sucursal #${a.sucursalId}`}</td>
            <td className="px-4 py-3 font-mono text-xs text-slate-500">{a.operacion}</td>
            <td className="px-4 py-3 text-center">
              <StatusBadge
                variante={a.resultado === 'AUTORIZADO' ? 'optimo' : 'critico'}
                texto={a.resultado}
              />
            </td>
            <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500">
              {a.fechaHora.slice(0, 16).replace('T', ' ')}
            </td>
          </tr>
        ))}
      </tbody>
    </DataTableShell>
  );
}
