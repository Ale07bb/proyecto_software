import type { Transferencia } from '@/api/inventario';
import { DataTableShell } from '@/components/ui/DataTableShell';
import { EmptyState } from '@/components/ui/EmptyState';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { FilaTransferencia, type Paso } from './FilaTransferencia';

interface Props {
  datos: Transferencia[];
  puede: (permiso: string) => boolean;
  alAvanzar: (t: Transferencia, paso: Paso) => void;
  alVerGuia: (t: Transferencia) => void;
}

export function TransferenciasTable({ datos, puede, alAvanzar, alVerGuia }: Props) {
  const { t } = useIdioma();

  if (datos.length === 0) {
    return <EmptyState titulo={t('transf.vacia')} descripcion="No se encontraron transferencias con los filtros activos." />;
  }

  return (
    <DataTableShell titulo={t('transf.titulo')}>
      <caption className="sr-only">{t('transf.titulo')}</caption>
      <thead>
        <tr>
          <th scope="col" className="pb-2">#</th>
          <th scope="col" className="pb-2">{t('transf.origen')} → {t('transf.destino')}</th>
          <th scope="col" className="pb-2">{t('transf.items')}</th>
          <th scope="col" className="pb-2">{t('comun.estado')}</th>
          <th scope="col" className="pb-2 text-right">{t('comun.acciones')}</th>
        </tr>
      </thead>
      <tbody>
        {datos.map((tr) => (
          <FilaTransferencia
            key={tr.id}
            tr={tr}
            puede={puede}
            alAvanzar={alAvanzar}
            alVerGuia={alVerGuia}
          />
        ))}
      </tbody>
    </DataTableShell>
  );
}
