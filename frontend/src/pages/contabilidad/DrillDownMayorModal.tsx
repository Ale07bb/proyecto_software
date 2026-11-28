import { useState } from 'react';
import {
  obtenerComprobante,
  obtenerMovimientosCuenta,
  type ComprobanteContable,
  type CuentaContable,
  type MovimientoMayorItem,
} from '@/api/contabilidad';
import { textoError } from '@/api/client';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos } from '@/utils/formato';

interface Props {
  cuenta: CuentaContable;
  alCerrar: () => void;
}

function ModalDetalle({ c, alCerrar }: { c: ComprobanteContable; alCerrar: () => void }) {
  const { t } = useIdioma();
  return (
    <div role="dialog" aria-modal="true" aria-label={t('contabilidad.detalleComprobante')} className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-xl rounded-lg bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between border-b pb-3">
          <div>
            <h4 className="text-lg font-bold text-slate-800">{c.nroComprobante}</h4>
            <p className="text-xs text-slate-500">{c.tipo} · {new Date(c.fecha).toLocaleDateString()}</p>
          </div>
          <button type="button" onClick={alCerrar} className="text-slate-400 hover:text-slate-600 text-lg">✕</button>
        </div>
        <p className="mt-3 text-sm italic text-slate-700 bg-slate-50 p-2 rounded border border-slate-100">{c.glosa}</p>
        <div className="mt-4 max-h-56 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 font-semibold text-slate-700">
              <tr>
                <th className="p-2">{t('contabilidad.cuenta')}</th>
                <th className="p-2">{t('contabilidad.concepto')}</th>
                <th className="p-2 text-right">{t('contabilidad.debe')}</th>
                <th className="p-2 text-right">{t('contabilidad.haber')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {c.detalles.map((d, i) => (
                <tr key={i}>
                  <td className="p-2 font-mono">{d.cuentaCodigo}</td>
                  <td className="p-2">{d.concepto}</td>
                  <td className="p-2 text-right font-mono">{bolivianos(d.debe)}</td>
                  <td className="p-2 text-right font-mono">{bolivianos(d.haber)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t font-semibold">
                <td colSpan={2} className="p-2 text-right">{t('comun.total')}:</td>
                <td className="p-2 text-right font-mono">{bolivianos(c.totalDebe)}</td>
                <td className="p-2 text-right font-mono">{bolivianos(c.totalHaber)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="mt-4 flex justify-end">
          <button type="button" onClick={alCerrar} className="rounded bg-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-300">
            {t('comun.cerrar')}
          </button>
        </div>
      </div>
    </div>
  );
}

function TablaMovimientosMayor({
  movimientos,
  sumaDebe,
  sumaHaber,
  saldoActual,
  onVerComp,
}: {
  movimientos: MovimientoMayorItem[];
  sumaDebe: number;
  sumaHaber: number;
  saldoActual: number;
  onVerComp: (id: number) => void;
}) {
  const { t } = useIdioma();
  return (
    <div className="max-h-80 overflow-y-auto rounded border border-slate-200">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-100 font-semibold text-slate-700 sticky top-0">
          <tr>
            <th className="p-2">{t('contabilidad.fecha')}</th>
            <th className="p-2">{t('contabilidad.nroComprobante')}</th>
            <th className="p-2">{t('contabilidad.glosa')}</th>
            <th className="p-2 text-right">{t('contabilidad.debe')}</th>
            <th className="p-2 text-right">{t('contabilidad.haber')}</th>
            <th className="p-2 text-right">{t('contabilidad.saldo')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {movimientos.map((m: MovimientoMayorItem, i: number) => (
            <tr key={i} className="hover:bg-slate-50">
              <td className="p-2 font-mono">{m.fechaContable}</td>
              <td className="p-2">
                <button
                  type="button"
                  onClick={() => onVerComp(m.asientoId)}
                  className="font-mono text-cobalt hover:underline font-semibold"
                  title="Ver comprobante de origen"
                >
                  {m.nroComprobante}
                </button>
              </td>
              <td className="p-2 max-w-xs truncate">{m.glosa}</td>
              <td className="p-2 text-right font-mono">{bolivianos(m.debe)}</td>
              <td className="p-2 text-right font-mono">{bolivianos(m.haber)}</td>
              <td className="p-2 text-right font-mono font-semibold">{bolivianos(m.saldoAcumulado)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-slate-50 font-bold border-t">
          <tr>
            <td colSpan={3} className="p-2 text-right">{t('comun.total')}:</td>
            <td className="p-2 text-right font-mono">{bolivianos(sumaDebe)}</td>
            <td className="p-2 text-right font-mono">{bolivianos(sumaHaber)}</td>
            <td className="p-2 text-right font-mono text-cobalt">{bolivianos(saldoActual)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function HeaderDrillDownMayor({
  cuenta,
  datos,
  alCerrar,
}: {
  cuenta: CuentaContable;
  datos: { tipoSaldo: string; saldoActual: number } | null;
  alCerrar: () => void;
}) {
  const { t } = useIdioma();
  return (
    <div className="flex flex-wrap items-center justify-between border-b pb-3 gap-2">
      <div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm font-bold text-cobalt">{cuenta.codigo}</span>
          <h3 className="text-lg font-bold text-slate-800">{cuenta.nombre}</h3>
        </div>
        <p className="text-xs text-slate-500">{cuenta.tipo} · {t('contabilidad.libroMayor')}</p>
      </div>
      <div className="flex items-center gap-3">
        {datos && (
          <span className={`rounded px-2.5 py-1 text-xs font-bold ${
            datos.tipoSaldo === 'DEUDOR' ? 'bg-blue-100 text-cobalt' : 'bg-emerald-100 text-emerald'
          }`}>
            {datos.tipoSaldo}: {bolivianos(datos.saldoActual)}
          </span>
        )}
        <button type="button" onClick={alCerrar} className="text-slate-400 hover:text-slate-600 text-xl font-bold">✕</button>
      </div>
    </div>
  );
}

export function DrillDownMayorModal({ cuenta, alCerrar }: Props) {
  const { t } = useIdioma();
  const [compActivo, setCompActivo] = useState<ComprobanteContable | null>(null);
  const [errorComp, setErrorComp] = useState<string | null>(null);

  const { datos, cargando } = useDatos(
    () => obtenerMovimientosCuenta(cuenta.id || 1),
    [cuenta.id],
  );

  const verComp = async (asientoId: number) => {
    try {
      setErrorComp(null);
      const c = await obtenerComprobante(asientoId);
      setCompActivo(c);
    } catch (err: unknown) {
      setErrorComp(textoError(err));
    }
  };

  let contenido = <p className="py-8 text-center text-sm text-slate-500">Sin movimientos registrados para esta cuenta.</p>;
  if (cargando) {
    contenido = <p className="py-8 text-center text-sm text-slate-500">{t('comun.cargando')}</p>;
  } else if (datos && datos.movimientos.length > 0) {
    contenido = (
      <TablaMovimientosMayor
        movimientos={datos.movimientos}
        sumaDebe={datos.sumaDebe}
        sumaHaber={datos.sumaHaber}
        saldoActual={datos.saldoActual}
        onVerComp={(id) => void verComp(id)}
      />
    );
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Drill-down Libro Mayor" className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-4xl rounded-lg bg-white p-6 shadow-2xl space-y-4">
        <HeaderDrillDownMayor cuenta={cuenta} datos={datos} alCerrar={alCerrar} />
        {errorComp && <p role="alert" className="text-xs text-red-600 bg-red-50 p-2 rounded border border-red-200">{errorComp}</p>}
        {contenido}
        <div className="flex justify-end pt-2 border-t">
          <button type="button" onClick={alCerrar} className="rounded bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200">
            {t('comun.cerrar')}
          </button>
        </div>
      </div>
      {compActivo && <ModalDetalle c={compActivo} alCerrar={() => setCompActivo(null)} />}
    </div>
  );
}
