import { useState } from 'react';
import type { ItemInventario } from '@/api/inventario';
import { DataTableShell } from '@/components/ui/DataTableShell';
import { EmptyState } from '@/components/ui/EmptyState';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { FilaInventario } from './FilaInventario';

export function InventarioTable({ items }: { items: ItemInventario[] }) {
  const { t } = useIdioma();
  const [abierta, setAbierta] = useState<string | null>(null);

  if (items.length === 0) {
    return <EmptyState titulo={t('comun.sinDatos')} descripcion="No se encontraron registros en esta sucursal." />;
  }

  return (
    <DataTableShell dataAudit="tabla-inventario" titulo={t('inventario.titulo')}>
      <caption className="sr-only">{t('inventario.titulo')}</caption>
      <thead>
        <tr>
          <th scope="col" className="pb-2">{t('comun.medicamento')}</th>
          <th scope="col" className="pb-2 text-right">{t('inventario.disponible')}</th>
          <th scope="col" className="pb-2 text-right">{t('inventario.bloqueado')}</th>
          <th scope="col" className="pb-2">{t('inventario.vence')}</th>
          <th scope="col" className="pb-2">{t('comun.estado')}</th>
          <th scope="col" className="pb-2 text-right">{t('inventario.lotes')}</th>
        </tr>
      </thead>
      <tbody>
        {items.map((i) => {
          const clave = `${i.sucursalId}:${i.medicamentoId}`;
          return (
            <FilaInventario
              key={clave}
              item={i}
              abierta={abierta === clave}
              alAlternar={() => setAbierta(abierta === clave ? null : clave)}
            />
          );
        })}
      </tbody>
    </DataTableShell>
  );
}
