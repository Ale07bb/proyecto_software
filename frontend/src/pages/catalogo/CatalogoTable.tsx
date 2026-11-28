import type { Medicamento } from '@/api/inventario';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { DataTableShell } from '@/components/ui/DataTableShell';
import { EmptyState } from '@/components/ui/EmptyState';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface Props {
  lista: Medicamento[];
  cargando: boolean;
  puedeGestionar: boolean;
  alEditar: (m: Medicamento) => void;
  alDarDeBaja: (m: Medicamento) => void;
}

export function CatalogoTable({ lista, cargando, puedeGestionar, alEditar, alDarDeBaja }: Props) {
  const { t } = useIdioma();
  if (cargando) return <p className="text-sm text-slate-500 py-4">{t('inicio.cargando')}</p>;
  if (lista.length === 0) return <EmptyState titulo={t('comun.sinDatos')} descripcion="No se encontraron medicamentos en el catálogo" />;

  return (
    <DataTableShell>
      <caption className="sr-only">{t('catalogo.titulo')}</caption>
      <thead>
        <tr>
          <th scope="col" className="py-3.5 px-4 font-semibold">{t('catalogo.codigo')}</th>
          <th scope="col" className="py-3.5 px-4 font-semibold">{t('comun.medicamento')}</th>
          <th scope="col" className="py-3.5 px-4 text-right font-semibold">{t('catalogo.precio')}</th>
          <th scope="col" className="py-3.5 px-4 text-right font-semibold">{t('catalogo.minimo')} / {t('catalogo.reorden')}</th>
          <th scope="col" className="py-3.5 px-4 font-semibold">{t('comun.estado')}</th>
          {puedeGestionar && <th scope="col" className="py-3.5 px-4 text-right font-semibold">{t('comun.acciones')}</th>}
        </tr>
      </thead>
      <tbody className="divide-y divide-border-clean">
        {lista.map((m) => {
          const activo = m.estado === 'ACTIVO';
          return (
            <tr key={m.id} className="h-14 transition-colors hover:bg-slate-50/75">
              <td className="px-4 font-mono text-xs tabular-nums text-slate-600">{m.codigoBarras}</td>
              <td className="px-4">
                <span className="font-semibold text-slate-900">{m.nombreComercial}</span>
                <p className="text-xs text-slate-500">{m.principioActivo} · {m.concentracion} · {m.formaFarmaceutica}</p>
              </td>
              <td className="px-4 text-right font-medium text-slate-900 tabular-nums">{m.precioVentaBase.toFixed(2)}</td>
              <td className="px-4 text-right text-xs text-slate-600 tabular-nums">{m.stockMinimo} / {m.puntoReorden}</td>
              <td className="px-4">
                <StatusBadge variante={activo ? 'optimo' : 'neutro'} texto={activo ? t('catalogo.activo') : t('catalogo.inactivo')} />
              </td>
              {puedeGestionar && (
                <td className="px-4 text-right whitespace-nowrap space-x-2">
                  <button type="button" onClick={() => alEditar(m)} className="rounded p-1 text-slate-600 hover:text-cobalt hover:bg-slate-100" title={t('usuarios.editar')} aria-label={t('usuarios.editar')}>
                    <span className="underline">{t('usuarios.editar')}</span>
                  </button>
                  {activo && (
                    <button type="button" onClick={() => alDarDeBaja(m)} className="rounded p-1 text-red-600 hover:text-red-700 hover:bg-red-50" title={t('catalogo.baja')} aria-label={t('catalogo.baja')}>
                      <span className="underline">{t('catalogo.baja')}</span>
                    </button>
                  )}
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </DataTableShell>
  );
}
