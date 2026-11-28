import { useState, type FormEvent } from 'react';
import type { FiltroBitacora } from '@/api/administracion';
import { Campo } from '@/components/Campo';
import { useIdioma } from '@/i18n/IdiomaProvider';

/** Filtros de la bitacora: accion y rango de fechas (el rango abarca el dia completo de "hasta"). */
export function FiltrosBitacora({ alFiltrar }: { alFiltrar: (f: FiltroBitacora) => void }) {
  const { t } = useIdioma();
  const [accion, setAccion] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    alFiltrar({
      accion: accion.trim().toUpperCase() || undefined,
      desde: desde ? new Date(`${desde}T00:00:00`).toISOString() : undefined,
      hasta: hasta ? new Date(`${hasta}T23:59:59`).toISOString() : undefined,
    });
  };

  return (
    <form onSubmit={enviar} className="flex flex-wrap items-end gap-3" role="search">
      <Campo id="b-accion" etiqueta={t('bitacora.accion')}>
        {(p) => <input {...p} value={accion} onChange={(e) => setAccion(e.target.value)} placeholder="LOGIN_OK" />}
      </Campo>
      <Campo id="b-desde" etiqueta={t('bitacora.desde')}>
        {(p) => <input {...p} type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />}
      </Campo>
      <Campo id="b-hasta" etiqueta={t('bitacora.hasta')}>
        {(p) => <input {...p} type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />}
      </Campo>
      <button type="submit" className="rounded bg-cobalt px-4 py-2 font-semibold text-white">{t('bitacora.filtrar')}</button>
    </form>
  );
}
