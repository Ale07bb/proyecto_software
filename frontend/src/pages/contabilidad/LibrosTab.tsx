import { useEffect, useState } from 'react';
import {
  obtenerBalanceComprobacion,
  obtenerLibroDiario,
  obtenerLibroMayor,
  type BalanceComprobacionResumen,
  type CuentaContable,
  type LibroDiarioResumen,
  type LibroMayorResumen,
} from '@/api/contabilidad';
import { estiloCampo } from '@/components/Campo';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos } from '@/utils/formato';
import { descargarDesdeApi } from '@/api/descargas';

interface Props {
  gestionId: number;
  cuentasImputables: CuentaContable[];
}

type TipoLibro = 'DIARIO' | 'MAYOR' | 'BALANCE_COMPROBACION';

function TablaDiario({ l }: { l: LibroDiarioResumen }) {
  const { t } = useIdioma();
  const asientos = l?.asientos ?? [];
  return (
    <table className="w-full text-left text-xs">
      <thead className="bg-slate-100 text-slate-700">
        <tr>
          <th className="p-2.5">{t('contabilidad.fecha')}</th>
          <th className="p-2.5">{t('contabilidad.nroComprobante')}</th>
          <th className="p-2.5">{t('contabilidad.glosa')} / {t('contabilidad.cuenta')}</th>
          <th className="p-2.5 text-right">{t('contabilidad.debe')} (Bs.)</th>
          <th className="p-2.5 text-right">{t('contabilidad.haber')} (Bs.)</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {asientos.map((a) => {
          const fechaStr = a.fecha || (a as unknown as { fechaContable?: string }).fechaContable;
          const fechaFmt = fechaStr ? new Date(fechaStr).toLocaleDateString() : '—';
          const detalles = a.detalles ?? [];
          return (
            <tr key={a.id} className="hover:bg-slate-50">
              <td className="p-2.5 align-top">{fechaFmt}</td>
              <td className="p-2.5 align-top font-mono font-semibold">{a.nroComprobante}</td>
              <td className="p-2.5">
                <p className="font-semibold text-slate-800">{a.glosa}</p>
                <div className="mt-1 space-y-0.5">
                  {detalles.map((d, idx) => (
                    <div key={idx} className="flex justify-between text-slate-600">
                      <span>{d.cuentaCodigo} · {d.concepto}</span>
                      <span className="font-mono">{d.debe > 0 ? bolivianos(d.debe) : `(Haber: ${bolivianos(d.haber)})`}</span>
                    </div>
                  ))}
                </div>
              </td>
              <td className="p-2.5 text-right align-top font-mono font-semibold">{bolivianos(a.totalDebe)}</td>
              <td className="p-2.5 text-right align-top font-mono font-semibold">{bolivianos(a.totalHaber)}</td>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr className="border-t bg-slate-50 font-semibold text-slate-800">
          <td colSpan={3} className="p-2.5 text-right">{t('comun.total')}:</td>
          <td className="p-2.5 text-right font-mono">{bolivianos(l?.totalDebe ?? 0)}</td>
          <td className="p-2.5 text-right font-mono">{bolivianos(l?.totalHaber ?? 0)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

function TablaMayor({ m }: { m: LibroMayorResumen }) {
  const { t } = useIdioma();
  const movimientos = m?.movimientos ?? [];
  return (
    <table className="w-full text-left text-xs">
      <thead className="bg-slate-100 text-slate-700">
        <tr>
          <th className="p-2.5">{t('contabilidad.fecha')}</th>
          <th className="p-2.5">{t('contabilidad.nroComprobante')}</th>
          <th className="p-2.5">{t('contabilidad.concepto')}</th>
          <th className="p-2.5 text-right">{t('contabilidad.debe')}</th>
          <th className="p-2.5 text-right">{t('contabilidad.haber')}</th>
          <th className="p-2.5 text-right">{t('contabilidad.saldo')}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {movimientos.map((mov, idx) => {
          const fechaMov = mov.fecha || (mov as unknown as { fechaContable?: string }).fechaContable;
          const fechaFmt = fechaMov ? new Date(fechaMov).toLocaleDateString() : '—';
          return (
            <tr key={idx} className="hover:bg-slate-50">
              <td className="p-2.5">{fechaFmt}</td>
              <td className="p-2.5 font-mono">{mov.nroComprobante}</td>
              <td className="p-2.5">{mov.glosa}</td>
              <td className="p-2.5 text-right font-mono">{bolivianos(mov.debe)}</td>
              <td className="p-2.5 text-right font-mono">{bolivianos(mov.haber)}</td>
              <td className="p-2.5 text-right font-mono font-semibold">{bolivianos(mov.saldo)}</td>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr className="border-t bg-slate-50 font-semibold text-slate-800">
          <td colSpan={3} className="p-2.5 text-right">{t('comun.total')}:</td>
          <td className="p-2.5 text-right font-mono">{bolivianos(m?.totalDebe ?? 0)}</td>
          <td className="p-2.5 text-right font-mono">{bolivianos(m?.totalHaber ?? 0)}</td>
          <td className="p-2.5 text-right font-mono">{bolivianos(m?.saldoFinal ?? 0)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

function BalanceComprobacionFooter({ b }: { b: BalanceComprobacionResumen }) {
  const { t } = useIdioma();
  return (
    <tfoot>
      <tr className="border-t bg-slate-50 font-semibold text-slate-800">
        <td colSpan={2} className="p-2.5 text-right">{t('comun.total')}:</td>
        <td className="p-2.5 text-right font-mono">{bolivianos(b?.totalDebe ?? 0)}</td>
        <td className="p-2.5 text-right font-mono">{bolivianos(b?.totalHaber ?? 0)}</td>
        <td className="p-2.5 text-right font-mono">{bolivianos(b?.totalDeudor ?? 0)}</td>
        <td className="p-2.5 text-right font-mono">{bolivianos(b?.totalAcreedor ?? 0)}</td>
      </tr>
    </tfoot>
  );
}

function TablaBalanceComprobacion({ b }: { b: BalanceComprobacionResumen }) {
  const { t } = useIdioma();
  const filas = b?.filas ?? [];
  return (
    <table className="w-full text-left text-xs">
      <thead className="bg-slate-100 text-slate-700">
        <tr>
          <th className="p-2.5">{t('contabilidad.codigo')}</th>
          <th className="p-2.5">{t('contabilidad.nombreCuenta')}</th>
          <th className="p-2.5 text-right">{t('contabilidad.sumaDebe')}</th>
          <th className="p-2.5 text-right">{t('contabilidad.sumaHaber')}</th>
          <th className="p-2.5 text-right">{t('contabilidad.saldoDeudor')}</th>
          <th className="p-2.5 text-right">{t('contabilidad.saldoAcreedor')}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {filas.map((f) => (
          <tr key={f.codigo} className="hover:bg-slate-50">
            <td className="p-2.5 font-mono">{f.codigo}</td>
            <td className="p-2.5">{f.nombre}</td>
            <td className="p-2.5 text-right font-mono">{bolivianos(f.totalDebe)}</td>
            <td className="p-2.5 text-right font-mono">{bolivianos(f.totalHaber)}</td>
            <td className="p-2.5 text-right font-mono">{bolivianos(f.saldoDeudor)}</td>
            <td className="p-2.5 text-right font-mono">{bolivianos(f.saldoAcreedor)}</td>
          </tr>
        ))}
      </tbody>
      <BalanceComprobacionFooter b={b} />
    </table>
  );
}

interface BarraLibrosProps {
  tipoLibro: TipoLibro;
  cuentaMayor: string;
  cuentas: CuentaContable[];
  alCambiarTipo: (t: TipoLibro) => void;
  alCambiarCuenta: (c: string) => void;
  alExportar: (f: 'pdf' | 'xlsx' | 'json') => void;
}

function BarraAccionesLibros({ tipoLibro, cuentaMayor, cuentas, alCambiarTipo, alCambiarCuenta, alExportar }: BarraLibrosProps) {
  const { t } = useIdioma();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <select aria-label={t('contabilidad.seleccionarLibro')} value={tipoLibro} onChange={(e) => alCambiarTipo(e.target.value as TipoLibro)} className={`${estiloCampo} w-60`}>
          <option value="DIARIO">{t('contabilidad.libroDiario')}</option>
          <option value="MAYOR">{t('contabilidad.libroMayor')}</option>
          <option value="BALANCE_COMPROBACION">{t('contabilidad.balanceComprobacion')}</option>
        </select>
        {tipoLibro === 'MAYOR' && (
          <select aria-label={t('contabilidad.cuentaMayor')} value={cuentaMayor} onChange={(e) => alCambiarCuenta(e.target.value)} className={`${estiloCampo} w-72`}>
            {cuentas.map((c) => (<option key={c.codigo} value={c.codigo}>{c.codigo} - {c.nombre}</option>))}
          </select>
        )}
      </div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => alExportar('pdf')} className="rounded border border-red-600 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100">PDF</button>
        <button type="button" onClick={() => alExportar('xlsx')} className="rounded border border-emerald bg-emerald/10 px-3 py-1.5 text-xs font-semibold text-emerald hover:bg-emerald/20">Excel (XLSX)</button>
        <button type="button" onClick={() => alExportar('json')} className="rounded border border-slate-400 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">JSON</button>
      </div>
    </div>
  );
}

function ContenidoLibro({ tipoLibro, diario, mayor, balanceComp }: { tipoLibro: TipoLibro; diario: LibroDiarioResumen | null; mayor: LibroMayorResumen | null; balanceComp: BalanceComprobacionResumen | null }) {
  if (tipoLibro === 'DIARIO' && diario) return <TablaDiario l={diario} />;
  if (tipoLibro === 'MAYOR' && mayor) return <TablaMayor m={mayor} />;
  if (tipoLibro === 'BALANCE_COMPROBACION' && balanceComp) return <TablaBalanceComprobacion b={balanceComp} />;
  return null;
}

function resolverRutaLibro(t: TipoLibro): string {
  if (t === 'DIARIO') return 'libro-diario';
  if (t === 'MAYOR') return 'libro-mayor';
  return 'balance-comprobacion';
}

export function LibrosTab({ gestionId, cuentasImputables }: Props) {
  const { t } = useIdioma();
  const [tipoLibro, setTipoLibro] = useState<TipoLibro>('DIARIO');
  const [cuentaMayor, setCuentaMayor] = useState<string>(cuentasImputables[0]?.codigo ?? '1.1.1.01.001');
  const [diario, setDiario] = useState<LibroDiarioResumen | null>(null);
  const [mayor, setMayor] = useState<LibroMayorResumen | null>(null);
  const [balanceComp, setBalanceComp] = useState<BalanceComprobacionResumen | null>(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    let cancel = false;
    setCargando(true);
    const cargar = async () => {
      if (tipoLibro === 'DIARIO') {
        const r = await obtenerLibroDiario({ gestionId });
        if (!cancel) setDiario(r);
      } else if (tipoLibro === 'MAYOR' && cuentaMayor) {
        const r = await obtenerLibroMayor({ cuentaCodigo: cuentaMayor, gestionId });
        if (!cancel) setMayor(r);
      } else if (tipoLibro === 'BALANCE_COMPROBACION') {
        const r = await obtenerBalanceComprobacion({ gestionId });
        if (!cancel) setBalanceComp(r);
      }
    };
    void cargar().finally(() => { if (!cancel) setCargando(false); });
    return () => { cancel = true; };
  }, [tipoLibro, gestionId, cuentaMayor]);

  const exportar = (formato: 'pdf' | 'xlsx' | 'json') => {
    const rutaBase = resolverRutaLibro(tipoLibro);
    const ext = formato === 'xlsx' ? 'csv' : formato;
    void descargarDesdeApi(
      `/contabilidad/${rutaBase}?gestionId=${gestionId}&formato=${formato}`,
      `${rutaBase}_${gestionId}.${ext}`,
    );
  };

  return (
    <div className="space-y-4">
      <BarraAccionesLibros
        tipoLibro={tipoLibro}
        cuentaMayor={cuentaMayor}
        cuentas={cuentasImputables}
        alCambiarTipo={setTipoLibro}
        alCambiarCuenta={setCuentaMayor}
        alExportar={exportar}
      />
      {cargando ? <p className="py-8 text-center text-sm text-slate-500">{t('comun.cargando')}</p> : (
        <div className="overflow-x-auto rounded border border-slate-200 bg-white shadow-sm">
          <ContenidoLibro tipoLibro={tipoLibro} diario={diario} mayor={mayor} balanceComp={balanceComp} />
        </div>
      )}
    </div>
  );
}
