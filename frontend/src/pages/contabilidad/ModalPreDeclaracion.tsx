import type { SimulacionTributaria } from '@/api/contabilidad';
import { bolivianos } from '@/utils/formato';

function Formulario200PreDec({ d }: { d: SimulacionTributaria }) {
  return (
    <div className="rounded border border-blue-200 bg-blue-50/50 p-3">
      <h4 className="font-bold text-cobalt uppercase mb-2">Formulario 200 Versión 3 (IVA - Impuesto al Valor Agregado)</h4>
      <div className="space-y-1 divide-y divide-blue-100">
        <div className="flex justify-between py-1"><span>[Casilla 13] Ventas Brutas Facturadas</span><span className="font-bold">{bolivianos(d.ventasBrutas)}</span></div>
        <div className="flex justify-between py-1"><span>[Casilla 55] Débito Fiscal IVA (13%)</span><span className="font-bold text-red-700">{bolivianos(d.debitoFiscal)}</span></div>
        <div className="flex justify-between py-1"><span>[Casilla 26] Compras Vinculadas Facturadas</span><span className="font-bold">{bolivianos(d.comprasBrutas)}</span></div>
        <div className="flex justify-between py-1"><span>[Casilla 114] Crédito Fiscal IVA (13%)</span><span className="font-bold text-emerald">{bolivianos(d.creditoFiscal)}</span></div>
        <div className="flex justify-between py-1"><span>[Casilla 635] Saldo Crédito Fiscal Período Anterior</span><span className="font-bold">{bolivianos(d.saldoCreditoAnterior)}</span></div>
        <div className="flex justify-between py-1 bg-blue-100/70 font-bold px-1 rounded">
          <span>[Casilla 592] Impuesto Neto Determinado a Pagar en Efectivo</span>
          <span className="text-red-700">{bolivianos(d.ivaPagar)}</span>
        </div>
        <div className="flex justify-between py-1 text-slate-600">
          <span>[Casilla 593] Saldo Crédito Fiscal a Favor Contribuyente Siguiente Mes</span>
          <span>{bolivianos(d.saldoCreditoSiguienteMes)}</span>
        </div>
      </div>
    </div>
  );
}

function Formulario400PreDec({ d }: { d: SimulacionTributaria }) {
  return (
    <div className="rounded border border-amber-200 bg-amber-50/50 p-3">
      <h4 className="font-bold text-amber-800 uppercase mb-2">Formulario 400 Versión 3 (IT - Impuesto a las Transacciones)</h4>
      <div className="space-y-1 divide-y divide-amber-100">
        <div className="flex justify-between py-1"><span>[Casilla 13] Total Ingresos Brutos Devengados</span><span className="font-bold">{bolivianos(d.ingresosBrutosIT)}</span></div>
        <div className="flex justify-between py-1"><span>[Casilla 909] Impuesto IT Determinado (3%)</span><span className="font-bold text-red-700">{bolivianos(d.itBruto)}</span></div>
        <div className="flex justify-between py-1"><span>[Casilla 664] Compensación IUE Pagado (Ley 843 Art. 77)</span><span className="font-bold text-emerald">- {bolivianos(d.iueCompensado)}</span></div>
        <div className="flex justify-between py-1 bg-amber-100/70 font-bold px-1 rounded">
          <span>[Casilla 576] Saldo IT Neto a Pagar en Ventanilla / SIAT</span>
          <span className="text-red-700">{bolivianos(d.itEfectivoPagar)}</span>
        </div>
        <div className="flex justify-between py-1 text-slate-600">
          <span>Remanente IUE no compensado para futuros períodos</span>
          <span>{bolivianos(d.saldoIueRemanente)}</span>
        </div>
      </div>
    </div>
  );
}

export function ModalPreDeclaracion({ data, alCerrar }: { data: SimulacionTributaria; alCerrar: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="Pre-Declaración Tributaria SIN" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:fixed print:inset-0 print:bg-white print:p-0 print:z-50 print:block">
      <div className="w-full max-w-2xl rounded-lg bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto print:max-h-none print:overflow-visible print:shadow-none print:w-full print:max-w-none print:p-6">
        <div className="flex items-start justify-between border-b pb-3">
          <div>
            <h3 className="text-lg font-bold text-slate-800">Pre-Declaración Tributaria Oficial SIN (Ley 843)</h3>
            <p className="text-xs text-slate-500">Período Fiscal: {data.periodo} · R-01 Cumplimiento Impositivo</p>
          </div>
          <button type="button" onClick={alCerrar} className="text-slate-400 hover:text-slate-600 text-lg font-bold print:hidden">✕</button>
        </div>

        <div className="space-y-4 text-xs font-mono">
          <Formulario200PreDec d={data} />
          <Formulario400PreDec d={data} />
        </div>

        <div className="rounded border border-slate-200 bg-slate-50 p-3 text-xs flex justify-between items-center">
          <div>
            <p className="font-semibold text-slate-700">Responsable: Lic. Leidy Sanizo (Administración & Finanzas)</p>
            <p className="text-slate-500 text-[11px]">Validación conforme D.S. 21530, D.S. 21532 y D.S. 5327</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-slate-500">Total a Pagar SIN:</p>
            <p className="text-sm font-bold text-red-600">{bolivianos(data.totalTributosEfectivoPagar)}</p>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 print:hidden">
          <button type="button" onClick={() => window.print()} className="rounded border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            Imprimir Formulario
          </button>
          <button type="button" onClick={alCerrar} className="rounded bg-cobalt px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700">
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
