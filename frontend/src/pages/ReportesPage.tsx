import { useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { useDatos } from '@/hooks/useDatos';
import { PageHeader } from '@/components/ui/PageHeader';
import { apiReportes, type ResumenFiscal, type ReporteVentaItem, type ReporteRotacionItem } from '@/api/reportes';
import { descargarDesdeApi } from '@/api/descargas';
import { TarjetasKpis } from './reportes/TarjetasKpis';
import { BarraPestanasReportes, type TabReporte } from './reportes/BarraPestanasReportes';
import { ContenidoReportes } from './reportes/ContenidoReportes';

function BotonesExportacion({ onDescargar }: { onDescargar: (f: 'xlsx' | 'pdf') => void }) {
  const { t } = useIdioma();
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onDescargar('xlsx')}
        className="inline-flex h-11 items-center gap-2 rounded-lg border border-border-clean bg-surface px-4 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
      >
        <FileSpreadsheet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
        <span>{t('reportes.exportarXlsx')}</span>
      </button>
      <button
        type="button"
        onClick={() => onDescargar('pdf')}
        className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary-orange px-4 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 transition-colors"
      >
        <FileText className="h-4 w-4" aria-hidden="true" />
        <span>{t('reportes.exportarPdf')}</span>
      </button>
    </div>
  );
}

export function ReportesPage() {
  const { t } = useIdioma();
  const [tab, setTab] = useState<TabReporte>('ventas');

  const { datos: kpis } = useDatos(() => apiReportes.indicadores(), []);
  const { datos: ventas, cargando: cv } = useDatos(
    () => (tab === 'ventas' ? apiReportes.ventas() : Promise.resolve([])), [tab],
  );
  const { datos: rotacion, cargando: cr } = useDatos(
    () => (tab === 'rotacion' ? apiReportes.rotacion() : Promise.resolve([])), [tab],
  );
  const { datos: fiscal, cargando: cf } = useDatos(
    () => (tab === 'fiscal' ? apiReportes.fiscal(11, 2026) : Promise.resolve(null)), [tab],
  );

  const cargando = cv || cr || cf;
  const descargar = (formato: 'xlsx' | 'pdf') => {
    const ext = formato === 'xlsx' ? 'csv' : 'pdf';
    void descargarDesdeApi(`/reportes/${tab}?formato=${formato}`, `reporte_${tab}.${ext}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        titulo={t('reportes.titulo')}
        subtitulo={t('reportes.subtitulo')}
        accion={<BotonesExportacion onDescargar={descargar} />}
      />
      <TarjetasKpis kpis={kpis ?? null} />
      <div className="space-y-0">
        <BarraPestanasReportes tab={tab} onCambiarTab={setTab} />
        {cargando ? (
          <p role="status" className="py-8 text-center text-sm text-slate-500 bg-surface rounded-b-xl border border-t-0 border-border-clean">
            {t('comun.cargando')}
          </p>
        ) : (
          <div className="rounded-b-xl border border-t-0 border-border-clean bg-surface overflow-hidden">
            <ContenidoReportes
              tab={tab}
              ventas={(ventas as ReporteVentaItem[]) ?? []}
              rotacion={(rotacion as ReporteRotacionItem[]) ?? []}
              fiscal={(fiscal as ResumenFiscal) ?? null}
            />
          </div>
        )}
      </div>
    </div>
  );
}
