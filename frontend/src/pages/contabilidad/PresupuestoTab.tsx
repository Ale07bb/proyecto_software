import { useEffect, useState, type FormEvent } from 'react';
import {
  guardarPresupuesto,
  obtenerEjecucionPresupuestaria,
  type CuentaContable,
  type EjecucionItem,
} from '@/api/contabilidad';
import { textoError } from '@/api/client';
import { estiloCampo } from '@/components/Campo';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos, porcentaje } from '@/utils/formato';

interface Props {
  gestionId: number;
  cuentasImputables: CuentaContable[];
  puedeGestionar: boolean;
}

interface ModalProps {
  gestionId: number;
  cuentas: CuentaContable[];
  alCerrar: () => void;
  alGuardar: () => void;
}

const CLAVES_MES = [
  'contabilidad.mes_1',
  'contabilidad.mes_2',
  'contabilidad.mes_3',
  'contabilidad.mes_4',
  'contabilidad.mes_5',
  'contabilidad.mes_6',
  'contabilidad.mes_7',
  'contabilidad.mes_8',
  'contabilidad.mes_9',
  'contabilidad.mes_10',
  'contabilidad.mes_11',
  'contabilidad.mes_12',
] as const;

function ModalAsignarPresupuesto({ gestionId, cuentas, alCerrar, alGuardar }: ModalProps) {
  const { t } = useIdioma();
  const [cuentaModal, setCuentaModal] = useState(cuentas[0]?.codigo ?? '');
  const [mesModal, setMesModal] = useState(1);
  const [montoModal, setMontoModal] = useState('');
  const [errorModal, setErrorModal] = useState<string | null>(null);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    try {
      setErrorModal(null);
      await guardarPresupuesto({
        gestionId,
        cuentaCodigo: cuentaModal,
        mes: Number(mesModal),
        montoPresupuestado: Number(montoModal),
      });
      alGuardar();
    } catch (err) {
      setErrorModal(textoError(err));
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={t('contabilidad.asignarPresupuesto')} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form onSubmit={enviar} className="w-full max-w-md space-y-3 rounded bg-white p-6 shadow-xl">
        <h3 className="text-lg font-bold text-slate-800">{t('contabilidad.asignarPresupuesto')}</h3>
        {errorModal && <p role="alert" className="text-sm font-medium text-red-600">{errorModal}</p>}
        <div>
          <label htmlFor="pre-cta" className="mb-1 block text-xs font-medium">{t('contabilidad.cuenta')}</label>
          <select id="pre-cta" value={cuentaModal} onChange={(e) => setCuentaModal(e.target.value)} className={estiloCampo}>
            {cuentas.map((c) => (<option key={c.codigo} value={c.codigo}>{c.codigo} - {c.nombre}</option>))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="pre-mes" className="mb-1 block text-xs font-medium">{t('contabilidad.mes')}</label>
            <select id="pre-mes" value={mesModal} onChange={(e) => setMesModal(Number(e.target.value))} className={estiloCampo}>
              {CLAVES_MES.map((k, i) => (<option key={i + 1} value={i + 1}>{t(k)}</option>))}
            </select>
          </div>
          <div>
            <label htmlFor="pre-monto" className="mb-1 block text-xs font-medium">{t('contabilidad.monto')} (Bs.)</label>
            <input id="pre-monto" type="number" step="0.01" min="0" required value={montoModal} onChange={(e) => setMontoModal(e.target.value)} className={estiloCampo} />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-3">
          <button type="button" onClick={alCerrar} className="rounded border px-4 py-2 text-sm">{t('comun.cancelar')}</button>
          <button type="submit" className="rounded bg-cobalt px-4 py-2 text-sm font-semibold text-white">{t('comun.guardar')}</button>
        </div>
      </form>
    </div>
  );
}

function TablaPresupuesto({ ejecucion }: { ejecucion: EjecucionItem[] }) {
  const { t } = useIdioma();
  return (
    <div className="overflow-x-auto rounded border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-100 text-slate-700">
          <tr>
            <th className="p-2.5">{t('contabilidad.codigo')}</th>
            <th className="p-2.5">{t('contabilidad.cuenta')}</th>
            <th className="p-2.5 text-right">{t('contabilidad.presupuestado')} (Bs.)</th>
            <th className="p-2.5 text-right">{t('contabilidad.ejecutado')} (Bs.)</th>
            <th className="p-2.5 text-right">{t('contabilidad.desvio')} (Bs.)</th>
            <th className="p-2.5 text-center">{t('contabilidad.porcentajeEjecucion')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {ejecucion.length === 0 ? (
            <tr><td colSpan={6} className="py-6 text-center text-slate-500">{t('contabilidad.sinPresupuestos')}</td></tr>
          ) : (
            ejecucion.map((it) => (
              <tr key={it.cuentaCodigo} className="hover:bg-slate-50">
                <td className="p-2.5 font-mono">{it.cuentaCodigo}</td>
                <td className="p-2.5 font-medium">{it.cuentaNombre}</td>
                <td className="p-2.5 text-right font-mono">{bolivianos(it.presupuestado)}</td>
                <td className="p-2.5 text-right font-mono font-semibold">{bolivianos(it.ejecutado)}</td>
                <td className={`p-2.5 text-right font-mono font-semibold ${it.desvio >= 0 ? 'text-emerald' : 'text-red-600'}`}>{bolivianos(it.desvio)}</td>
                <td className="p-2.5 text-center">
                  <div className="flex items-center justify-center gap-2">
                    <div className="h-2 w-24 overflow-hidden rounded bg-slate-200">
                      <div className={`h-full ${it.porcentajeEjecucion > 1 ? 'bg-amber-500' : 'bg-emerald'}`} style={{ width: `${Math.min(it.porcentajeEjecucion * 100, 100)}%` }} />
                    </div>
                    <span className="font-mono text-xs">{porcentaje(it.porcentajeEjecucion)}</span>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function PresupuestoTab({ gestionId, cuentasImputables, puedeGestionar }: Props) {
  const { t } = useIdioma();
  const [ejecucion, setEjecucion] = useState<EjecucionItem[]>([]);
  const [mes, setMes] = useState<number>(0);
  const [cargando, setCargando] = useState(false);
  const [mostrarModal, setMostrarModal] = useState(false);

  const cargar = async () => {
    setCargando(true);
    try {
      setEjecucion(await obtenerEjecucionPresupuestaria({ gestionId, ...(mes > 0 && { mes }) }));
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    void cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gestionId, mes]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="mes-filtro" className="text-xs font-medium text-slate-700">{t('contabilidad.mes')}:</label>
          <select id="mes-filtro" value={mes} onChange={(e) => setMes(Number(e.target.value))} className={`${estiloCampo} w-40 text-xs`}>
            <option value={0}>{t('contabilidad.todoElAnio')}</option>
            {CLAVES_MES.map((k, i) => (<option key={i + 1} value={i + 1}>{t(k)}</option>))}
          </select>
        </div>
        {puedeGestionar && (
          <button type="button" onClick={() => setMostrarModal(true)} className="rounded bg-cobalt px-4 py-2 text-xs font-semibold text-white shadow hover:bg-blue-700">
            + {t('contabilidad.asignarPresupuesto')}
          </button>
        )}
      </div>
      {cargando ? <p className="py-8 text-center text-sm text-slate-500">{t('comun.cargando')}</p> : <TablaPresupuesto ejecucion={ejecucion} />}
      {mostrarModal && (
        <ModalAsignarPresupuesto gestionId={gestionId} cuentas={cuentasImputables} alCerrar={() => setMostrarModal(false)} alGuardar={() => { setMostrarModal(false); void cargar(); }} />
      )}
    </div>
  );
}
