import { useState } from 'react';
import {
  anularComprobante,
  type ComprobanteContable,
  type CuentaContable,
} from '@/api/contabilidad';
import { formatearFechaSegura } from '@/api/contabilidad.normalizadores';
import { textoError } from '@/api/client';
import { estiloCampo } from '@/components/Campo';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos } from '@/utils/formato';
import { CrearComprobanteModal } from './CrearComprobanteModal';

interface Props {
  comprobantes: ComprobanteContable[];
  cuentasImputables: CuentaContable[];
  gestionId: number;
  puedeGestionar: boolean;
  alActualizar: () => void;
}

function ModalDetalleComprobante({ c, alCerrar }: { c: ComprobanteContable; alCerrar: () => void }) {
  const { t } = useIdioma();
  return (
    <div role="dialog" aria-modal="true" aria-label={t('contabilidad.detalleComprobante')} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-2xl rounded bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between border-b pb-3">
          <div>
            <h3 className="text-lg font-bold text-slate-800">{c.nroComprobante}</h3>
            <p className="text-xs text-slate-500">{c.tipo} · {formatearFechaSegura(c.fecha || (c as unknown as { fechaContable?: string }).fechaContable)}</p>
          </div>
          <button type="button" onClick={alCerrar} className="text-slate-400 hover:text-slate-600">✖</button>
        </div>
        <p className="mt-3 text-sm italic text-slate-700">{c.glosa}</p>
        {c.motivoAnulacion && (
          <p className="mt-1 text-xs font-medium text-red-600">{t('contabilidad.motivoAnulacion')}: {c.motivoAnulacion}</p>
        )}
        <div className="mt-4 max-h-60 overflow-y-auto">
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
              {(c.detalles ?? []).map((d, i) => (
                <tr key={i}>
                  <td className="p-2 font-mono">{d.cuentaCodigo}</td>
                  <td className="p-2">{d.concepto || (d as unknown as { glosaLinea?: string }).glosaLinea || c.glosa || 'Movimiento'}</td>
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
        <div className="mt-5 flex justify-end">
          <button type="button" onClick={alCerrar} className="rounded border px-4 py-2 text-sm">{t('comun.cerrar')}</button>
        </div>
      </div>
    </div>
  );
}

function ModalAnulacion({ alCerrar, alConfirmar }: { alCerrar: () => void; alConfirmar: (motivo: string) => void }) {
  const { t } = useIdioma();
  const [motivo, setMotivo] = useState('');
  return (
    <div role="dialog" aria-modal="true" aria-label={t('contabilidad.anularComprobante')} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form onSubmit={(e) => { e.preventDefault(); alConfirmar(motivo.trim()); }} className="w-full max-w-md rounded bg-white p-6 shadow-xl">
        <h3 className="text-lg font-bold text-slate-800">{t('contabilidad.anularComprobante')}</h3>
        <p className="mt-2 text-xs text-slate-600">{t('contabilidad.avisoAnulacion')}</p>
        <div className="mt-3">
          <label htmlFor="mot-anul" className="mb-1 block text-xs font-medium">{t('contabilidad.motivo')}</label>
          <input id="mot-anul" required minLength={5} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={estiloCampo} />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={alCerrar} className="rounded border px-4 py-2 text-sm">{t('comun.cancelar')}</button>
          <button type="submit" className="rounded bg-red-600 px-4 py-2 text-sm font-semibold text-white">{t('contabilidad.confirmarAnulacion')}</button>
        </div>
      </form>
    </div>
  );
}

interface FilaProps {
  c: ComprobanteContable;
  puedeGestionar: boolean;
  alVer: () => void;
  alAnular: () => void;
}

function FilaComprobante({ c, puedeGestionar, alVer, alAnular }: FilaProps) {
  const { t } = useIdioma();
  const fechaTexto = formatearFechaSegura(c.fecha || (c as unknown as { fechaContable?: string }).fechaContable);
  const esValido = c.estado === 'VIGENTE';
  return (
    <tr className="hover:bg-slate-50">
      <td className="px-4 py-2 font-mono text-xs font-semibold">{c.nroComprobante}</td>
      <td className="px-4 py-2 text-xs">{fechaTexto}</td>
      <td className="px-4 py-2 text-xs"><span className="rounded bg-slate-200 px-2 py-0.5 font-medium">{c.tipo}</span></td>
      <td className="max-w-xs truncate px-4 py-2 text-xs text-slate-700">{c.glosa}</td>
      <td className="px-4 py-2 text-right font-mono text-xs font-semibold">{bolivianos(c.totalDebe)}</td>
      <td className="px-4 py-2 text-center text-xs">
        {esValido ? (
          <span className="inline-flex items-center gap-1 rounded bg-emerald/10 px-2 py-0.5 font-semibold text-emerald">
            <span className="glyph-text">✔</span> {t('contabilidad.contabilizado')}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 font-semibold text-red-600">
            <span className="glyph-text">✖</span> {t('contabilidad.anulado')}
          </span>
        )}
      </td>
      <td className="space-x-2 px-4 py-2 text-center text-xs">
        <button type="button" onClick={alVer} className="font-medium text-cobalt underline">{t('comun.ver')}</button>
        {puedeGestionar && esValido && (
          <button type="button" onClick={alAnular} className="font-medium text-red-600 underline">{t('contabilidad.anular')}</button>
        )}
      </td>
    </tr>
  );
}

interface BarraProps {
  filtroTipo: string;
  alCambiarTipo: (t: string) => void;
  puedeGestionar: boolean;
  alCrear: () => void;
}

function BarraAccionesComprobantes({ filtroTipo, alCambiarTipo, puedeGestionar, alCrear }: BarraProps) {
  const { t } = useIdioma();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <select aria-label={t('contabilidad.filtrarTipo')} value={filtroTipo} onChange={(e) => alCambiarTipo(e.target.value)} className={`${estiloCampo} w-44`}>
        <option value="TODOS">{t('contabilidad.todosLosTipos')}</option>
        <option value="INGRESO">{t('contabilidad.tipoIngreso')}</option>
        <option value="EGRESO">{t('contabilidad.tipoEgreso')}</option>
        <option value="TRASPASO">{t('contabilidad.tipoTraspaso')}</option>
      </select>
      {puedeGestionar && (
        <button type="button" onClick={alCrear} className="rounded bg-cobalt px-4 py-2 font-semibold text-white shadow hover:bg-blue-700">
          + {t('contabilidad.nuevoComprobante')}
        </button>
      )}
    </div>
  );
}

export function ComprobantesTab({ comprobantes, cuentasImputables, gestionId, puedeGestionar, alActualizar }: Props) {
  const { t } = useIdioma();
  const [filtroTipo, setFiltroTipo] = useState<string>('TODOS');
  const [seleccionado, setSeleccionado] = useState<ComprobanteContable | null>(null);
  const [mostrarCrear, setMostrarCrear] = useState(false);
  const [anulandoId, setAnulandoId] = useState<number | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  const filtrados = comprobantes.filter((c) => filtroTipo === 'TODOS' || c.tipo === filtroTipo);

  const ejecutarAnulacion = async (motivo: string) => {
    if (!anulandoId) return;
    try {
      setErrorAccion(null);
      await anularComprobante(anulandoId, motivo);
      setAnulandoId(null);
      alActualizar();
    } catch (err) {
      setErrorAccion(textoError(err));
    }
  };

  return (
    <div className="space-y-4">
      {errorAccion && <p role="alert" className="text-sm font-semibold text-red-600">{errorAccion}</p>}
      <BarraAccionesComprobantes filtroTipo={filtroTipo} alCambiarTipo={setFiltroTipo} puedeGestionar={puedeGestionar} alCrear={() => setMostrarCrear(true)} />
      <div className="overflow-x-auto rounded border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-700">
            <tr>
              <th className="px-4 py-2">{t('contabilidad.nroComprobante')}</th>
              <th className="px-4 py-2">{t('contabilidad.fecha')}</th>
              <th className="px-4 py-2">{t('contabilidad.tipo')}</th>
              <th className="px-4 py-2">{t('contabilidad.glosa')}</th>
              <th className="px-4 py-2 text-right">{t('contabilidad.monto')} (Bs.)</th>
              <th className="px-4 py-2 text-center">{t('contabilidad.estado')}</th>
              <th className="px-4 py-2 text-center">{t('comun.acciones')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtrados.length === 0 ? (
              <tr><td colSpan={7} className="py-6 text-center text-slate-500">{t('contabilidad.sinComprobantes')}</td></tr>
            ) : (
              filtrados.map((c) => (
                <FilaComprobante key={c.id} c={c} puedeGestionar={puedeGestionar} alVer={() => setSeleccionado(c)} alAnular={() => setAnulandoId(c.id)} />
              ))
            )}
          </tbody>
        </table>
      </div>
      {seleccionado && <ModalDetalleComprobante c={seleccionado} alCerrar={() => setSeleccionado(null)} />}
      {anulandoId !== null && <ModalAnulacion alCerrar={() => setAnulandoId(null)} alConfirmar={ejecutarAnulacion} />}
      {mostrarCrear && (
        <CrearComprobanteModal gestionId={gestionId} cuentasImputables={cuentasImputables} alCerrar={() => setMostrarCrear(false)} alGuardar={() => { setMostrarCrear(false); alActualizar(); }} />
      )}
    </div>
  );
}
