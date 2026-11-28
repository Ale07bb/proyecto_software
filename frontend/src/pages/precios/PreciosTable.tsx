import type { PrecioMedicamento } from '@/api/compras';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { DataTableShell } from '@/components/ui/DataTableShell';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilaPrecio } from './FilaPrecio';

interface Props {
  precios: PrecioMedicamento[];
  puedeGestionar: boolean;
  alGuardar: (medicamentoId: number, nuevo: number) => Promise<void>;
}

export function PreciosTable({ precios, puedeGestionar, alGuardar }: Props) {
  const { t } = useIdioma();

  if (precios.length === 0) {
    return <EmptyState titulo="No se encontraron medicamentos" />;
  }

  return (
    <DataTableShell>
      <caption className="sr-only">{t('precios.titulo')}</caption>
      <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase text-slate-700">
        <tr>
          <th scope="col" className="py-3.5 pr-4 pl-4 text-left">{t('comun.medicamento')}</th>
          <th scope="col" className="py-3.5 pr-4 text-right">{t('precios.costo')}</th>
          <th scope="col" className="py-3.5 pr-4 text-right">{t('precios.precio')}</th>
          <th scope="col" className="py-3.5 pr-4 text-right">{t('precios.margen')}</th>
          {puedeGestionar && (
            <th scope="col" className="py-3.5 pr-4 text-right">{t('comun.acciones')}</th>
          )}
        </tr>
      </thead>
      <tbody className="divide-y divide-border-clean bg-white">
        {precios.map((p) => (
          <FilaPrecio
            key={p.medicamentoId}
            precio={p}
            puedeGestionar={puedeGestionar}
            alGuardar={alGuardar}
          />
        ))}
      </tbody>
    </DataTableShell>
  );
}
