import type { Sugerencia } from '@/api/compras';
import { DataTableShell } from '@/components/ui/DataTableShell';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { FilaSugerencia, cantidadDe, costoDe, type Ajuste } from './FilaSugerencia';

export { cantidadDe, costoDe, type Ajuste };

interface TablaProps {
  sugerencias: Sugerencia[];
  excluidos: ReadonlySet<number>;
  ajustes: Readonly<Record<number, Ajuste>>;
  puedeGestionar: boolean;
  alIncluir: (medicamentoId: number, incluir: boolean) => void;
  alAjustar: (medicamentoId: number, cambios: Ajuste) => void;
}

export function TablaSugerencias({ sugerencias, excluidos, ajustes, puedeGestionar, alIncluir, alAjustar }: TablaProps) {
  const { t } = useIdioma();

  return (
    <DataTableShell titulo={t('reposicion.titulo')}>
      <caption className="sr-only">{t('reposicion.titulo')}</caption>
      <thead>
        <tr>
          {puedeGestionar && <th scope="col" className="pb-2"><span className="sr-only">{t('reposicion.incluir')}</span></th>}
          <th scope="col" className="pb-2">{t('comun.medicamento')}</th>
          <th scope="col" className="pb-2 text-right">{t('inventario.disponible')}</th>
          <th scope="col" className="pb-2 text-right">{t('catalogo.minimo')} / {t('catalogo.reorden')}</th>
          <th scope="col" className="pb-2 text-right">{t('reposicion.enCamino')}</th>
          <th scope="col" className="pb-2">{t('comun.estado')}</th>
          <th scope="col" className="pb-2">{t('reposicion.sugerido')}</th>
          {puedeGestionar && <th scope="col" className="pb-2">{t('compras.costo')}</th>}
        </tr>
      </thead>
      <tbody>
        {sugerencias.map((s) => (
          <FilaSugerencia
            key={`${s.sucursalId}:${s.medicamentoId}`}
            s={s}
            incluida={!excluidos.has(s.medicamentoId)}
            ajuste={ajustes[s.medicamentoId]}
            puedeGestionar={puedeGestionar}
            alIncluir={(i) => alIncluir(s.medicamentoId, i)}
            alAjustar={(c) => alAjustar(s.medicamentoId, c)}
          />
        ))}
      </tbody>
    </DataTableShell>
  );
}
