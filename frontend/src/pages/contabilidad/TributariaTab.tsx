import { useState } from 'react';
import { simularLiquidacionTributaria, type SimulacionTributaria } from '@/api/contabilidad';
import { estiloCampo } from '@/components/Campo';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos } from '@/utils/formato';
import { ModalPreDeclaracion } from './ModalPreDeclaracion';

interface Props {
  gestionId: number;
}

function TarjetaF200Iva({ d }: { d: SimulacionTributaria }) {
  return (
    <div className="rounded-lg border border-blue-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between border-b pb-2">
        <div>
          <h4 className="font-bold text-slate-800">Formulario 200 — IVA (13%)</h4>
          <p className="text-xs text-slate-500">Decreto Supremo N° 21530</p>
        </div>
        <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-bold text-cobalt">Alícuota 13%</span>
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between text-slate-600">
          <span>Ventas Facturadas:</span>
          <span className="font-mono font-medium">{bolivianos(d.ventasBrutas)}</span>
        </div>
        <div className="flex justify-between text-slate-800 font-semibold">
          <span>Débito Fiscal (13%):</span>
          <span className="font-mono text-red-600">+ {bolivianos(d.debitoFiscal)}</span>
        </div>
        <div className="flex justify-between text-slate-600 pt-1 border-t">
          <span>Compras Vinculadas:</span>
          <span className="font-mono font-medium">{bolivianos(d.comprasBrutas)}</span>
        </div>
        <div className="flex justify-between text-slate-800 font-semibold">
          <span>Crédito Fiscal (13%):</span>
          <span className="font-mono text-emerald">- {bolivianos(d.creditoFiscal)}</span>
        </div>
        <div className="flex justify-between text-slate-600 pt-1 border-t">
          <span>Crédito Fiscal Anterior:</span>
          <span className="font-mono text-emerald">- {bolivianos(d.saldoCreditoAnterior)}</span>
        </div>
      </div>

      <div className="rounded-md bg-blue-50 p-3 border border-blue-100 flex justify-between items-center">
        <div>
          <p className="text-xs font-semibold text-slate-700">IVA Neto a Pagar en Efectivo:</p>
          <p className="text-[11px] text-slate-500">
            {d.saldoCreditoSiguienteMes > 0
              ? `Crédito a favor próx. mes: ${bolivianos(d.saldoCreditoSiguienteMes)}`
              : 'Sin saldo de crédito a favor'}
          </p>
        </div>
        <span className="text-lg font-bold font-mono text-red-600">{bolivianos(d.ivaPagar)}</span>
      </div>
    </div>
  );
}

function TarjetaF400It({ d }: { d: SimulacionTributaria }) {
  return (
    <div className="rounded-lg border border-amber-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between border-b pb-2">
        <div>
          <h4 className="font-bold text-slate-800">Formulario 400 — IT (3%) + IUE</h4>
          <p className="text-xs text-slate-500">Ley 843 Art. 77 & D.S. 5327</p>
        </div>
        <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">Alícuota 3%</span>
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between text-slate-600">
          <span>Base Imponible Devengada:</span>
          <span className="font-mono font-medium">{bolivianos(d.ingresosBrutosIT)}</span>
        </div>
        <div className="flex justify-between text-slate-800 font-semibold">
          <span>IT Bruto Determinado (3%):</span>
          <span className="font-mono text-red-600">+ {bolivianos(d.itBruto)}</span>
        </div>
        <div className="flex justify-between text-slate-600 pt-1 border-t">
          <span>Bolsa IUE Disponible:</span>
          <span className="font-mono">{bolivianos(d.saldoIueDisponible)}</span>
        </div>
        <div className="flex justify-between text-emerald font-semibold">
          <span>Pago a Cuenta Compensado (Art. 77):</span>
          <span className="font-mono">- {bolivianos(d.iueCompensado)}</span>
        </div>
        <div className="flex justify-between text-slate-500 text-xs">
          <span>Remanente IUE no compensado:</span>
          <span className="font-mono">{bolivianos(d.saldoIueRemanente)}</span>
        </div>
      </div>

      <div className="rounded-md bg-amber-50 p-3 border border-amber-100 flex justify-between items-center">
        <div>
          <p className="text-xs font-semibold text-slate-700">IT Neto a Pagar en Efectivo:</p>
          <p className="text-[11px] text-slate-500">
            {d.iueCompensado >= d.itBruto ? '100% compensado con IUE pagado' : 'Saldo remanente por abonar'}
          </p>
        </div>
        <span className="text-lg font-bold font-mono text-red-600">{bolivianos(d.itEfectivoPagar)}</span>
      </div>
    </div>
  );
}

function SlidersTributarios({
  ventasBrutas,
  setVentasBrutas,
  comprasBrutas,
  setComprasBrutas,
  saldoCreditoAnt,
  setSaldoCreditoAnt,
  saldoIueDisp,
  setSaldoIueDisp,
}: {
  ventasBrutas: number;
  setVentasBrutas: (v: number) => void;
  comprasBrutas: number;
  setComprasBrutas: (c: number) => void;
  saldoCreditoAnt: number;
  setSaldoCreditoAnt: (s: number) => void;
  saldoIueDisp: number;
  setSaldoIueDisp: (s: number) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 border-t pt-4 text-xs">
      <div>
        <label htmlFor="slider-ventas" className="block font-medium text-slate-700 mb-1">
          Ventas Facturadas: <span className="font-bold font-mono text-cobalt">{bolivianos(ventasBrutas)}</span>
        </label>
        <input id="slider-ventas" type="range" min={0} max={400000} step={2500} value={ventasBrutas} onChange={(e) => setVentasBrutas(Number(e.target.value))} className="w-full h-2 bg-slate-200 rounded appearance-none cursor-pointer" />
      </div>
      <div>
        <label htmlFor="slider-compras" className="block font-medium text-slate-700 mb-1">
          Compras Vinculadas: <span className="font-bold font-mono text-cobalt">{bolivianos(comprasBrutas)}</span>
        </label>
        <input id="slider-compras" type="range" min={0} max={300000} step={2500} value={comprasBrutas} onChange={(e) => setComprasBrutas(Number(e.target.value))} className="w-full h-2 bg-slate-200 rounded appearance-none cursor-pointer" />
      </div>
      <div>
        <label htmlFor="slider-cf" className="block font-medium text-slate-700 mb-1">
          Crédito Fiscal Ant. (UFV): <span className="font-bold font-mono text-emerald">{bolivianos(saldoCreditoAnt)}</span>
        </label>
        <input id="slider-cf" type="range" min={0} max={20000} step={100} value={saldoCreditoAnt} onChange={(e) => setSaldoCreditoAnt(Number(e.target.value))} className="w-full h-2 bg-slate-200 rounded appearance-none cursor-pointer" />
      </div>
      <div>
        <label htmlFor="slider-iue" className="block font-medium text-slate-700 mb-1">
          IUE Pagado Ant. (Art. 77): <span className="font-bold font-mono text-emerald">{bolivianos(saldoIueDisp)}</span>
        </label>
        <input id="slider-iue" type="range" min={0} max={30000} step={200} value={saldoIueDisp} onChange={(e) => setSaldoIueDisp(Number(e.target.value))} className="w-full h-2 bg-slate-200 rounded appearance-none cursor-pointer" />
      </div>
    </div>
  );
}

interface BarraPeriodoProps {
  periodo: string;
  setPeriodo: (p: string) => void;
  onRecalcular: () => void;
  onVerSIN: () => void;
  deshabilitarSIN: boolean;
}

function BarraPeriodoYAcciones({ periodo, setPeriodo, onRecalcular, onVerSIN, deshabilitarSIN }: BarraPeriodoProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h3 className="text-lg font-bold text-slate-800">Liquidación Tributaria Mensual (Ley N° 843 & D.S. 5327)</h3>
        <p className="text-xs text-slate-500">Cálculo de Formularios 200 (IVA 13%), 400 (IT 3%) y Compensación de IUE en centavos exactos.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <label htmlFor="trib-periodo" className="block text-xs font-medium text-slate-600">Período:</label>
          <select id="trib-periodo" value={periodo} onChange={(e) => setPeriodo(e.target.value)} className={`${estiloCampo} w-36`}>
            {['2026-08', '2026-09', '2026-10', '2026-11', '2026-12'].map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <button type="button" onClick={onRecalcular} className="mt-4 rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
          Recalcular
        </button>
        <button type="button" onClick={onVerSIN} disabled={deshabilitarSIN} className="mt-4 rounded bg-cobalt px-4 py-1.5 text-xs font-semibold text-white shadow hover:bg-blue-700 disabled:opacity-50">
          Ver Pre-Declaración SIN
        </button>
      </div>
    </div>
  );
}

function ControlesLiquidacion(props: {
  periodo: string; setPeriodo: (p: string) => void;
  ventasBrutas: number; setVentasBrutas: (v: number) => void;
  comprasBrutas: number; setComprasBrutas: (c: number) => void;
  saldoCreditoAnt: number; setSaldoCreditoAnt: (s: number) => void;
  saldoIueDisp: number; setSaldoIueDisp: (s: number) => void;
  onRecalcular: () => void; onVerSIN: () => void; deshabilitarSIN: boolean;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm space-y-4">
      <BarraPeriodoYAcciones
        periodo={props.periodo} setPeriodo={props.setPeriodo}
        onRecalcular={props.onRecalcular} onVerSIN={props.onVerSIN}
        deshabilitarSIN={props.deshabilitarSIN}
      />
      <SlidersTributarios
        ventasBrutas={props.ventasBrutas} setVentasBrutas={props.setVentasBrutas}
        comprasBrutas={props.comprasBrutas} setComprasBrutas={props.setComprasBrutas}
        saldoCreditoAnt={props.saldoCreditoAnt} setSaldoCreditoAnt={props.setSaldoCreditoAnt}
        saldoIueDisp={props.saldoIueDisp} setSaldoIueDisp={props.setSaldoIueDisp}
      />
    </div>
  );
}

function ResumenObligacionCard({ datos, onVerSIN }: { datos: SimulacionTributaria; onVerSIN: () => void }) {
  return (
    <div className="rounded-lg bg-slate-900 p-5 text-white flex flex-wrap items-center justify-between gap-4 shadow-md">
      <div>
        <p className="text-xs uppercase tracking-wide text-slate-400">Total Obligación Tributaria en Efectivo (Período {datos.periodo})</p>
        <h4 className="text-2xl font-bold font-mono text-emerald">{bolivianos(datos.totalTributosEfectivoPagar)}</h4>
        <p className="text-xs text-slate-400">IVA a Pagar: {bolivianos(datos.ivaPagar)} · IT a Pagar: {bolivianos(datos.itEfectivoPagar)}</p>
      </div>
      <button type="button" onClick={onVerSIN} className="rounded bg-cobalt px-4 py-2 text-xs font-semibold text-white shadow hover:bg-blue-600 transition-colors">
        Descargar Resumen SIN
      </button>
    </div>
  );
}

export function TributariaTab({ gestionId }: Props) {
  const { t } = useIdioma();
  const [periodo, setPeriodo] = useState('2026-11');
  const [ventasBrutas, setVentasBrutas] = useState(100000);
  const [comprasBrutas, setComprasBrutas] = useState(50000);
  const [saldoCreditoAnt, setSaldoCreditoAnt] = useState(1200);
  const [saldoIueDisp, setSaldoIueDisp] = useState(8500);
  const [mostrarModalSIN, setMostrarModalSIN] = useState(false);

  const { datos, cargando, recargar } = useDatos(
    () => simularLiquidacionTributaria({ gestionId, periodo, ventasBrutas, comprasBrutas, saldoCreditoAnterior: saldoCreditoAnt, saldoIueDisponible: saldoIueDisp }),
    [gestionId, periodo, ventasBrutas, comprasBrutas, saldoCreditoAnt, saldoIueDisp],
  );

  return (
    <div className="space-y-6">
      <ControlesLiquidacion
        periodo={periodo} setPeriodo={setPeriodo} ventasBrutas={ventasBrutas} setVentasBrutas={setVentasBrutas}
        comprasBrutas={comprasBrutas} setComprasBrutas={setComprasBrutas} saldoCreditoAnt={saldoCreditoAnt} setSaldoCreditoAnt={setSaldoCreditoAnt}
        saldoIueDisp={saldoIueDisp} setSaldoIueDisp={setSaldoIueDisp} onRecalcular={() => recargar()} onVerSIN={() => setMostrarModalSIN(true)} deshabilitarSIN={!datos}
      />
      {cargando || !datos ? (
        <p className="py-12 text-center text-sm text-slate-500">{t('comun.cargando')}</p>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <TarjetaF200Iva d={datos} />
            <TarjetaF400It d={datos} />
          </div>
          <ResumenObligacionCard datos={datos} onVerSIN={() => setMostrarModalSIN(true)} />
        </>
      )}
      {mostrarModalSIN && datos && <ModalPreDeclaracion data={datos} alCerrar={() => setMostrarModalSIN(false)} />}
    </div>
  );
}
