import { FileText, Printer, ShieldCheck, ShieldAlert, X } from 'lucide-react';
import type { GuiaRemision } from '@/api/inventario';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { descargarDesdeApi } from '@/api/descargas';

interface Props {
  guia: GuiaRemision;
  transferenciaId?: number;
  alCerrar: () => void;
}

function GuiaModalHeader({ guia, alCerrar }: { guia: GuiaRemision; alCerrar: () => void }) {
  const { t } = useIdioma();
  return (
    <div className="flex items-center justify-between border-b border-border-clean pb-3">
      <div className="flex items-center gap-2">
        {guia.firmaValida ? (
          <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
        ) : (
          <ShieldAlert className="h-5 w-5 text-rose-600" aria-hidden="true" />
        )}
        <h2 className="text-base font-bold text-slate-900">{t('transf.guia')} {guia.numero}</h2>
      </div>
      <button
        type="button"
        onClick={alCerrar}
        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
      >
        <X className="h-4 w-4" aria-hidden="true" />
        {t('transf.cerrarGuia')}
      </button>
    </div>
  );
}

function GuiaModalLotes({ guia }: { guia: GuiaRemision }) {
  const { t } = useIdioma();
  return (
    <div className="space-y-2">
      <p className="font-medium text-slate-700 text-sm">
        {guia.origen.nombre} → {guia.destino.nombre} · <span className="tabular-nums text-slate-500">{new Date(guia.fechaDespacho).toLocaleString()}</span>
      </p>
      <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
        {guia.lotes.map((l) => (
          <li key={`${l.medicamentoId}-${l.numeroLote}`} className="tabular-nums">
            <span className="font-mono font-medium">{l.numeroLote}</span> · {l.cantidad} u. · {t('inventario.vencimiento')} {l.fechaVencimiento}
          </li>
        ))}
      </ul>
      <p role="status" className={`font-semibold text-sm ${guia.firmaValida ? 'text-emerald-700' : 'text-red-700'}`}>
        {guia.firmaValida ? `✔ ${t('transf.firmaValida')}` : `✖ ${t('transf.firmaInvalida')}`}
      </p>
      <div className="rounded bg-slate-50 p-2 border border-slate-200">
        <span className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Sello Digital HMAC-SHA256</span>
        <p className="break-all font-mono text-xs text-slate-600">{guia.firma}</p>
      </div>
    </div>
  );
}

function GuiaModalAcciones({ guia, transfId, alCerrar }: { guia: GuiaRemision; transfId: number; alCerrar: () => void }) {
  const { t } = useIdioma();
  return (
    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border-clean print:hidden no-print">
      <button
        type="button"
        className="inline-flex items-center gap-1.5 rounded-lg bg-primary-orange px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-orange-600 transition-colors"
        onClick={() => void descargarDesdeApi(`/transferencias/${transfId}/guia?formato=pdf`, `guia_remision_${guia.numero}.pdf`)}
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
        <span>Imprimir</span>
      </button>
      <button
        type="button"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
        onClick={alCerrar}
      >
        <X className="h-4 w-4" aria-hidden="true" />
        <span>{t('transf.cerrarGuia')}</span>
      </button>
    </div>
  );
}

export function TransferenciasGuiaModal({ guia, transferenciaId, alCerrar }: Props) {
  const { t } = useIdioma();
  const transfId = transferenciaId ?? (Number(guia.numero.replace(/\D/g, '')) || 1);

  return (
    <section aria-label={t('transf.guia')} className="rounded-xl border border-border-clean bg-surface p-5 shadow-sm space-y-3">
      <GuiaModalHeader guia={guia} alCerrar={alCerrar} />
      <GuiaModalLotes guia={guia} />
      <GuiaModalAcciones guia={guia} transfId={transfId} alCerrar={alCerrar} />
    </section>
  );
}
