import type { Proveedor } from '@/api/compras';
import { DataTableShell } from '@/components/ui/DataTableShell';
import { EmptyState } from '@/components/ui/EmptyState';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { FilaProveedor } from './FilaProveedor';

interface Props {
  lista: Proveedor[];
  puedeGestionar: boolean;
  alEditar: (p: Proveedor) => void;
  alCambiarEstado: (p: Proveedor) => void;
}

export function ProveedoresTable({ lista, puedeGestionar, alEditar, alCambiarEstado }: Props) {
  const { t } = useIdioma();

  if (lista.length === 0) {
    return <EmptyState titulo={t('comun.sinDatos')} descripcion="No se encontraron proveedores registrados." />;
  }

  return (
    <DataTableShell dataAudit="tabla-proveedores" titulo={t('proveedores.titulo')}>
      <caption className="sr-only">{t('proveedores.titulo')}</caption>
      <thead>
        <tr>
          <th scope="col" className="pb-2">{t('proveedores.nit')}</th>
          <th scope="col" className="pb-2">{t('proveedores.razon')}</th>
          <th scope="col" className="pb-2">{t('proveedores.contacto')}</th>
          <th scope="col" className="pb-2">{t('comun.estado')}</th>
          {puedeGestionar && <th scope="col" className="pb-2 text-right">{t('comun.acciones')}</th>}
        </tr>
      </thead>
      <tbody>
        {lista.map((p) => (
          <FilaProveedor
            key={p.id}
            p={p}
            puedeGestionar={puedeGestionar}
            alEditar={alEditar}
            alCambiarEstado={alCambiarEstado}
          />
        ))}
      </tbody>
    </DataTableShell>
  );
}
