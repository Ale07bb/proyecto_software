import { FileText, Printer, X } from 'lucide-react';
import type { Comprobante } from '@/api/ventas';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos } from '@/utils/formato';
import { descargarDesdeApi } from '@/api/descargas';

interface Props {
  comprobante: Comprobante;
  alCerrar: () => void;
}

/** Comprobante imprimible (RF-09): al imprimir solo sale este bloque, sin menus ni botones (clases `print:`). */
export function ComprobanteVenta({ comprobante: c, alCerrar }: Props) {
  const { t } = useIdioma();
  return (
    <section aria-label={t('ventas.comprobante')} className="space-y-2 rounded-lg border border-slate-300 bg-white p-4 shadow print:border-0 print:shadow-none">
      <header className="text-center">
        <p className="text-lg font-bold">{c.emisor.razonSocial}</p>
        <p className="text-sm">{c.emisor.sucursal}</p>
        <p className="text-sm font-semibold">{t('ventas.factura')} {c.nroFactura}</p>
        <p className="text-xs text-slate-600">{new Date(c.fechaHora).toLocaleString()} · {t('ventas.cajero')} {c.usuarioNombre}</p>
        {c.estado === 'ANULADA' && <p role="status" className="font-bold text-red-700">✖ {t('ventas.anulada')}: {c.motivoAnulacion}</p>}
      </header>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{t('ventas.comprobante')}</caption>
        <thead><tr><th scope="col">{t('comun.medicamento')}</th><th scope="col" className="text-right">{t('comun.cantidad')}</th><th scope="col" className="text-right">{t('ventas.precio')}</th><th scope="col" className="text-right">{t('ventas.subtotal')}</th></tr></thead>
        <tbody>
          {c.lineas.map((l) => (
            <tr key={l.id} className="border-t border-slate-200">
              <td className="py-1">{l.medicamentoNombre}<br /><span className="text-xs text-slate-600">{t('ventas.lote')} {l.numeroLote}</span></td>
              <td className="text-right">{l.cantidad}</td>
              <td className="text-right">{bolivianos(l.precioUnitario)}</td>
              <td className="text-right">{bolivianos(l.subtotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-right text-base font-bold">{t('ventas.total')}: {bolivianos(c.totalBruto)}</p>
      <p className="text-right text-xs text-slate-600">{t('ventas.ivaIncluido')}: {bolivianos(c.iva)}</p>
      <div className="flex flex-wrap items-center gap-2 pt-2 print:hidden no-print">
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary-orange px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-orange-600 transition-colors"
          onClick={() => void descargarDesdeApi(`/ventas/${c.id}/comprobante?formato=pdf`, `factura_${c.nroFactura}.pdf`)}
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          <span>Descargar PDF</span>
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-lg bg-cobalt px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
          onClick={() => window.print()}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>{t('ventas.imprimir')}</span>
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          onClick={alCerrar}
        >
          <X className="h-4 w-4" aria-hidden="true" />
          <span>{t('ventas.cerrar')}</span>
        </button>
      </div>
    </section>
  );
}
