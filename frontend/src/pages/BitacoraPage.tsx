import { useState } from 'react';
import { consultarBitacora, type FiltroBitacora } from '@/api/administracion';
import { Aviso } from '@/components/Aviso';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { FiltrosBitacora } from './bitacora/FiltrosBitacora';
import { TablaBitacora } from './bitacora/TablaBitacora';

/** Visor de la bitacora de auditoria (RF-20, RNF-08). Solo lectura: la base de datos impide editarla. */
export function BitacoraPage() {
  const { t } = useIdioma();
  const [filtro, setFiltro] = useState<FiltroBitacora>({ pagina: 1 });
  const bitacora = useDatos(() => consultarBitacora(filtro), [filtro]);
  const pagina = filtro.pagina ?? 1;
  const paginas = bitacora.datos ? Math.max(1, Math.ceil(bitacora.datos.total / bitacora.datos.tamano)) : 1;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('bitacora.titulo')}</h1>
      <p className="text-sm text-slate-600">{t('bitacora.inmutable')}</p>
      <FiltrosBitacora alFiltrar={(f) => setFiltro({ ...f, pagina: 1 })} />
      <Aviso mensaje={bitacora.error ? { tipo: 'error', texto: bitacora.error } : null} />
      <TablaBitacora pagina={bitacora.datos} />
      <nav aria-label="Paginación" className="flex items-center gap-3">
        <button type="button" disabled={pagina <= 1} onClick={() => setFiltro({ ...filtro, pagina: pagina - 1 })} className="rounded border border-slate-400 px-3 py-1 disabled:opacity-50">{t('bitacora.anterior')}</button>
        <span>{t('bitacora.pagina')} {pagina} {t('bitacora.de')} {paginas}</span>
        <button type="button" disabled={pagina >= paginas} onClick={() => setFiltro({ ...filtro, pagina: pagina + 1 })} className="rounded border border-slate-400 px-3 py-1 disabled:opacity-50">{t('bitacora.siguiente')}</button>
      </nav>
    </div>
  );
}
