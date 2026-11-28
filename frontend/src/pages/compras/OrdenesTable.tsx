import { useState } from 'react';
import type { OrdenCompra } from '@/api/compras';
import type { MensajeAviso } from '@/components/Aviso';
import { DataTableShell } from '@/components/ui/DataTableShell';
import { EmptyState } from '@/components/ui/EmptyState';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { FilaOrden } from './FilaOrden';

interface Props {
  ordenes: OrdenCompra[];
  alCambiar: (mensaje: MensajeAviso) => void;
}

export function OrdenesTable({ ordenes, alCambiar }: Props) {
  const { t } = useIdioma();
  const [abierta, setAbierta] = useState<number | null>(null);

  if (ordenes.length === 0) {
    return <EmptyState titulo={t('compras.vacia')} descripcion="No se encontraron órdenes de compra registradas." />;
  }

  return (
    <DataTableShell titulo={t('compras.titulo')}>
      <caption className="sr-only">{t('compras.titulo')}</caption>
      <thead>
        <tr>
          <th scope="col" className="pb-2">{t('compras.numero')}</th>
          <th scope="col" className="pb-2">{t('compras.proveedor')}</th>
          <th scope="col" className="pb-2">{t('comun.sucursal')}</th>
          <th scope="col" className="pb-2">{t('comun.estado')}</th>
          <th scope="col" className="pb-2 text-right">{t('compras.total')}</th>
          <th scope="col" className="pb-2 text-right">{t('comun.acciones')}</th>
        </tr>
      </thead>
      <tbody>
        {ordenes.map((o) => (
          <FilaOrden
            key={o.id}
            orden={o}
            abierta={abierta === o.id}
            alAlternar={() => setAbierta(abierta === o.id ? null : o.id)}
            alCambiar={alCambiar}
          />
        ))}
      </tbody>
    </DataTableShell>
  );
}
