import type { ActaNotarialDestruccion } from '@/api/contabilidad';
import { bolivianos } from '@/utils/formato';

function TablaLotesActa({ lotes, total }: { lotes: ActaNotarialDestruccion['lotesDestruidos']; total: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-200 text-xs">
        <thead className="bg-slate-100 font-semibold text-slate-600">
          <tr>
            <th className="py-2 px-3 text-left">Medicamento</th>
            <th className="py-2 px-2 text-left">Lote</th>
            <th className="py-2 px-2 text-center">Vencimiento</th>
            <th className="py-2 px-2 text-right">Cant.</th>
            <th className="py-2 px-3 text-right">Costo Total Bs.</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {lotes.map((l) => (
            <tr key={l.nroLote}>
              <td className="py-2 px-3 font-medium text-slate-800">{l.nombreMedicamento}</td>
              <td className="py-2 px-2 font-mono text-slate-600">{l.nroLote}</td>
              <td className="py-2 px-2 text-center text-slate-500">{l.fechaVencimiento}</td>
              <td className="py-2 px-2 text-right">{l.cantidad}</td>
              <td className="py-2 px-3 text-right font-bold text-slate-800">{bolivianos(l.costoTotal)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-slate-300 font-bold bg-slate-50">
            <td colSpan={4} className="py-2 px-3 text-right">VALOR TOTAL DEDUCIBLE (Bs.):</td>
            <td className="py-2 px-3 text-right text-red-700">{bolivianos(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export function ModalActaNotarial({ acta, alCerrar }: { acta: ActaNotarialDestruccion; alCerrar: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="Acta Notarial de Destrucción" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:fixed print:inset-0 print:bg-white print:p-0 print:z-50 print:block">
      <div className="w-full max-w-2xl rounded-lg bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto print:max-h-none print:overflow-visible print:shadow-none print:w-full print:max-w-none print:p-6">
        <div className="flex items-start justify-between border-b pb-3">
          <div>
            <h3 className="text-lg font-bold text-slate-800">Acta Notarial de Destrucción de Fármacos Caducados</h3>
            <p className="text-xs text-slate-500">{acta.normativaLegal} · Acta N° {acta.nroActa}</p>
          </div>
          <button type="button" onClick={alCerrar} className="text-slate-400 hover:text-slate-600 text-lg font-bold print:hidden">✕</button>
        </div>

        <div className="rounded border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
          <p><span className="font-semibold text-slate-600">Notaría de Fe Pública:</span> N° {acta.notarioNumero} — Dr(a). {acta.notarioNombre}</p>
          <p><span className="font-semibold text-slate-600">Sucursal / Establecimiento:</span> {acta.sucursalNombre}</p>
          <p><span className="font-semibold text-slate-600">Fecha y Hora de Diligencia:</span> {new Date(acta.fechaHoraEmision).toLocaleString('es-BO')}</p>
          <p><span className="font-semibold text-slate-600">Motivo:</span> {acta.motivoBaja}</p>
          <p><span className="font-semibold text-slate-600">Comprobante Contable Asociado:</span> <span className="font-mono font-bold text-cobalt">{acta.nroComprobante}</span> (Débito 5.2.1.06 / Crédito 1.1.4.01)</p>
        </div>

        <TablaLotesActa lotes={acta.lotesDestruidos} total={acta.costoTotalPerdidaBs} />

        <div className="rounded border border-emerald-200 bg-emerald/5 p-3 text-xs space-y-1">
          <p className="font-bold text-emerald">Sello Criptográfico de Integridad Notarial (HMAC-SHA256):</p>
          <p className="font-mono text-[10px] break-all text-slate-700">{acta.hashIntegridadHmac}</p>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t print:hidden">
          <button type="button" onClick={() => window.print()} className="rounded border border-slate-300 px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            🖨 Imprimir Acta
          </button>
          <button type="button" onClick={alCerrar} className="rounded bg-cobalt px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700">
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
