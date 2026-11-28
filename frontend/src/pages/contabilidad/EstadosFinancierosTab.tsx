import { useEffect, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import {
  obtenerBalanceGeneral,
  obtenerEstadoResultados,
  obtenerFlujoCaja,
  type BalanceGeneral,
  type EstadoResultados,
  type FlujoCaja,
  type SeccionBalance,
} from '@/api/contabilidad';
import { estiloCampo } from '@/components/Campo';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos } from '@/utils/formato';
import { descargarDesdeApi } from '@/api/descargas';

type TipoEstado = 'BALANCE_GENERAL' | 'ESTADO_RESULTADOS' | 'FLUJO_CAJA';

function SeccionCuentas({ seccion }: { seccion: SeccionBalance }) {
  const cuentas = seccion?.cuentas ?? [];
  const titulo = seccion?.titulo ?? 'CUENTAS';
  const total = seccion?.total ?? 0;
  return (
    <div className="rounded border border-slate-200 bg-white p-4 shadow-sm">
      <h4 className="border-b pb-2 font-bold text-slate-800">{titulo}</h4>
      <div className="mt-3 space-y-1.5 text-xs">
        {cuentas.map((c) => (
          <div key={c.codigo} className="flex justify-between border-b border-slate-100 py-1">
            <span>{c.codigo} · {c.nombre}</span>
            <span className="font-mono font-medium tabular-nums">{bolivianos(c.saldo)} Bs.</span>
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-between border-t pt-2 font-semibold text-slate-900">
        <span>Total {titulo}:</span>
        <span className="font-mono tabular-nums">{bolivianos(total)} Bs.</span>
      </div>
    </div>
  );
}

function BalanceCuadreBanner({ cuadrado, diferencia }: { cuadrado: boolean; diferencia: number }) {
  const { t } = useIdioma();
  return (
    <div className={`flex items-center justify-between rounded p-4 text-sm font-semibold ${cuadrado ? 'bg-emerald/10 text-emerald' : 'bg-red-50 text-red-700'}`}>
      <div className="flex items-center gap-2">
        <span className="glyph-text text-lg font-bold">{cuadrado ? '✔' : '✖'}</span>
        <span>{cuadrado ? t('contabilidad.balanceCuadradoExito') : t('contabilidad.balanceDescuadradoAviso')}</span>
      </div>
      <div className="font-mono text-xs tabular-nums">{t('contabilidad.diferencia')}: {bolivianos(diferencia ?? 0)} Bs.</div>
    </div>
  );
}

const obtenerSeccionActivo = (bg: BalanceGeneral): SeccionBalance => {
  if (bg.activo) return bg.activo;
  const cuentas = [...(bg.activoCorriente ?? []), ...(bg.activoNoCorriente ?? [])];
  return { titulo: 'ACTIVO', cuentas, total: bg.totalActivo ?? 0 };
};

const obtenerSeccionPasivo = (bg: BalanceGeneral): SeccionBalance => {
  if (bg.pasivo) return bg.pasivo;
  const cuentas = [...(bg.pasivoCorriente ?? []), ...(bg.pasivoNoCorriente ?? [])];
  return { titulo: 'PASIVO', cuentas, total: bg.totalPasivo ?? 0 };
};

function SeccionPatrimonio({ bg }: { bg: BalanceGeneral }) {
  const { t } = useIdioma();
  const patrCuentas = Array.isArray(bg.patrimonio) ? bg.patrimonio : (bg.patrimonio?.cuentas ?? []);
  const base = (bg.patrimonio as SeccionBalance)?.total ?? 0;
  const resEjercicio = bg.resultadoEjercicio ?? 0;
  const total = bg.totalPatrimonio ?? (base + resEjercicio);

  return (
    <div className="rounded border border-slate-200 bg-white p-4 shadow-sm">
      <h4 className="border-b pb-2 font-bold text-slate-800">{t('contabilidad.patrimonio')}</h4>
      <div className="mt-3 space-y-1.5 text-xs">
        {patrCuentas.map((c) => (
          <div key={c.codigo} className="flex justify-between border-b border-slate-100 py-1">
            <span>{c.codigo} · {c.nombre}</span>
            <span className="font-mono font-medium tabular-nums">{bolivianos(c.saldo)} Bs.</span>
          </div>
        ))}
        <div className="flex justify-between py-1 text-slate-700 italic">
          <span>{t('contabilidad.resultadoEjercicio')}</span>
          <span className="font-mono tabular-nums">{bolivianos(resEjercicio)} Bs.</span>
        </div>
      </div>
      <div className="mt-4 flex justify-between border-t pt-2 font-semibold text-slate-900">
        <span>{t('contabilidad.totalPatrimonio')}:</span>
        <span className="font-mono tabular-nums">{bolivianos(total)} Bs.</span>
      </div>
    </div>
  );
}

function VistaBalanceGeneral({ bg }: { bg: BalanceGeneral }) {
  const seccionActivo = obtenerSeccionActivo(bg);
  const seccionPasivo = obtenerSeccionPasivo(bg);

  return (
    <div className="space-y-4">
      <BalanceCuadreBanner cuadrado={bg.cuadrado} diferencia={bg.diferencia} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SeccionCuentas seccion={seccionActivo} />
        <div className="space-y-4">
          <SeccionCuentas seccion={seccionPasivo} />
          <SeccionPatrimonio bg={bg} />
        </div>
      </div>
      <div className="border-t border-slate-200 pt-3 text-center text-xs text-slate-500 font-medium">
        FARMACORP S.A. · Expresado en Bolivianos · Ley 843 / NC 11 · Gestión activa
      </div>
    </div>
  );
}

function VistaEstadoResultados({ er }: { er: EstadoResultados }) {
  const { t } = useIdioma();
  const iue = er.provisionIUE ?? er.iueEstimado ?? 0;

  return (
    <div className="max-w-2xl rounded border border-slate-200 bg-white p-6 shadow-sm space-y-4">
      <h3 className="border-b pb-2 text-base font-bold text-slate-800">{t('contabilidad.estadoResultados')}</h3>
      <div className="space-y-2 text-sm">
        <div className="flex justify-between py-1.5"><span className="font-medium text-slate-700">{t('contabilidad.ingresosOperativos')}</span><span className="font-mono tabular-nums">{bolivianos(er.ingresosOperativos)} Bs.</span></div>
        <div className="flex justify-between py-1.5 text-slate-600"><span>(-) {t('contabilidad.costoVentas')}</span><span className="font-mono tabular-nums">({bolivianos(er.costoVentas)}) Bs.</span></div>
        <div className="flex justify-between rounded bg-slate-50 px-2 py-1.5 font-semibold text-slate-900 border-t"><span>(=) {t('contabilidad.utilidadBruta')}</span><span className="font-mono tabular-nums">{bolivianos(er.utilidadBruta)} Bs.</span></div>
        <div className="flex justify-between py-1.5 text-slate-600"><span>(-) {t('contabilidad.gastosOperativos')}</span><span className="font-mono tabular-nums">({bolivianos(er.gastosOperativos)}) Bs.</span></div>
        <div className="flex justify-between rounded bg-slate-50 px-2 py-1.5 font-semibold text-slate-900 border-t"><span>(=) {t('contabilidad.utilidadOperativa')}</span><span className="font-mono tabular-nums">{bolivianos(er.utilidadOperativa)} Bs.</span></div>
        <div className="flex justify-between py-1.5 text-slate-600"><span>(-) {t('contabilidad.provisionIUE')} (Ley 843, 25 %)</span><span className="font-mono tabular-nums">({bolivianos(iue)}) Bs.</span></div>
        <div className="flex justify-between rounded bg-blue-50 px-3 py-2 text-base font-bold text-cobalt border-t-2 border-slate-900"><span>(=) {t('contabilidad.utilidadNeta')}</span><span className="font-mono tabular-nums">{bolivianos(er.utilidadNeta)} Bs.</span></div>
      </div>
      <div className="border-t border-slate-200 pt-3 text-center text-xs text-slate-500 font-medium">
        FARMACORP S.A. · Expresado en Bolivianos · Ley 843 / NC 11 · Gestión activa
      </div>
    </div>
  );
}

function VistaFlujoCaja({ fc }: { fc: FlujoCaja }) {
  const { t } = useIdioma();
  const entradas = fc.entradasOperativas ?? fc.entradasEfectivo ?? 0;
  const salidas = fc.salidasOperativas ?? fc.salidasEfectivo ?? 0;
  const flujoNeto = fc.flujoOperativoNeto ?? fc.flujoNeto ?? 0;
  const saldoFinal = fc.saldoFinalCaja ?? fc.saldoEfectivo ?? 0;

  return (
    <div className="max-w-2xl rounded border border-slate-200 bg-white p-6 shadow-sm space-y-4">
      <h3 className="border-b pb-2 text-base font-bold text-slate-800">{t('contabilidad.flujoCaja')}</h3>
      <div className="space-y-2 text-sm">
        <div className="flex justify-between py-1.5 font-medium text-emerald"><span>(+) {t('contabilidad.entradasOperativas')}</span><span className="font-mono tabular-nums">{bolivianos(entradas)} Bs.</span></div>
        <div className="flex justify-between py-1.5 font-medium text-red-600"><span>(-) {t('contabilidad.salidasOperativas')}</span><span className="font-mono tabular-nums">({bolivianos(salidas)}) Bs.</span></div>
        <div className="flex justify-between rounded bg-slate-50 px-2 py-2 font-bold text-slate-900 border-t"><span>(=) {t('contabilidad.flujoOperativoNeto')}</span><span className="font-mono tabular-nums">{bolivianos(flujoNeto)} Bs.</span></div>
        <div className="flex justify-between rounded bg-blue-50 px-3 py-2 text-base font-bold text-cobalt border-t-2 border-slate-900"><span>{t('contabilidad.saldoFinalCaja')}</span><span className="font-mono tabular-nums">{bolivianos(saldoFinal)} Bs.</span></div>
      </div>
      <div className="border-t border-slate-200 pt-3 text-center text-xs text-slate-500 font-medium">
        FARMACORP S.A. · Expresado en Bolivianos · Ley 843 / NC 11 · Gestión activa
      </div>
    </div>
  );
}

function BotonesExportacionEF({ onExportar }: { onExportar: (f: 'xlsx' | 'pdf') => void }) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onExportar('xlsx')}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
      >
        <FileSpreadsheet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
        <span>Descargar Excel</span>
      </button>
      <button
        type="button"
        onClick={() => onExportar('pdf')}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary-orange px-3 text-xs font-semibold text-white shadow-sm hover:bg-orange-600 transition-colors"
      >
        <FileText className="h-4 w-4" aria-hidden="true" />
        <span>Descargar PDF</span>
      </button>
    </div>
  );
}

export function EstadosFinancierosTab({ gestionId }: { gestionId: number }) {
  const { t } = useIdioma();
  const [tipoEstado, setTipoEstado] = useState<TipoEstado>('BALANCE_GENERAL');
  const [bg, setBg] = useState<BalanceGeneral | null>(null);
  const [er, setEr] = useState<EstadoResultados | null>(null);
  const [fc, setFc] = useState<FlujoCaja | null>(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    let cancel = false;
    setCargando(true);
    Promise.all([
      obtenerBalanceGeneral({ gestionId }).catch(() => null),
      obtenerEstadoResultados({ gestionId }).catch(() => null),
      obtenerFlujoCaja({ gestionId }).catch(() => null),
    ]).then(([resBg, resEr, resFc]) => {
      if (cancel) return;
      if (resBg) setBg(resBg);
      if (resEr) setEr(resEr);
      if (resFc) setFc(resFc);
    }).finally(() => {
      if (!cancel) setCargando(false);
    });
    return () => { cancel = true; };
  }, [gestionId]);

  const alExportar = (formato: 'xlsx' | 'pdf') => {
    const anio = gestionId || 2026;
    const mapeo: Record<TipoEstado, { ep: string; nombre: string }> = {
      BALANCE_GENERAL: { ep: 'balance-general', nombre: `balance_general_${anio}` },
      ESTADO_RESULTADOS: { ep: 'estado-resultados', nombre: `estado_de_resultados_${anio}` },
      FLUJO_CAJA: { ep: 'flujo-caja', nombre: `flujo_de_caja_${anio}` },
    };
    const target = mapeo[tipoEstado] ?? mapeo.BALANCE_GENERAL;
    const ext = formato === 'pdf' ? 'pdf' : 'csv';
    void descargarDesdeApi(
      `/contabilidad/${target.ep}?gestionId=${anio}&formato=${formato}`,
      `${target.nombre}.${ext}`,
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <select aria-label={t('contabilidad.seleccionarEstado')} value={tipoEstado} onChange={(e) => setTipoEstado(e.target.value as TipoEstado)} className={`${estiloCampo} w-64`}>
          <option value="BALANCE_GENERAL">{t('contabilidad.balanceGeneral')}</option>
          <option value="ESTADO_RESULTADOS">{t('contabilidad.estadoResultados')}</option>
          <option value="FLUJO_CAJA">{t('contabilidad.flujoCaja')}</option>
        </select>
        <BotonesExportacionEF onExportar={alExportar} />
      </div>
      {cargando ? <p className="py-8 text-center text-sm text-slate-500">{t('comun.cargando')}</p> : (
        <div>
          {tipoEstado === 'BALANCE_GENERAL' && bg && <VistaBalanceGeneral bg={bg} />}
          {tipoEstado === 'ESTADO_RESULTADOS' && er && <VistaEstadoResultados er={er} />}
          {tipoEstado === 'FLUJO_CAJA' && fc && <VistaFlujoCaja fc={fc} />}
        </div>
      )}
    </div>
  );
}
