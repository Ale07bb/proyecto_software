import { useState, type FormEvent } from 'react';
import { crearComprobante, type CuentaContable, type TipoComprobante } from '@/api/contabilidad';
import { textoError } from '@/api/client';
import { estiloCampo } from '@/components/Campo';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos } from '@/utils/formato';

interface Props {
  gestionId: number;
  cuentasImputables: CuentaContable[];
  alCerrar: () => void;
  alGuardar: () => void;
}

export interface RenglonForm {
  cuentaCodigo: string;
  concepto: string;
  debe: number;
  haber: number;
}

const renglonVacio = (codigo = ''): RenglonForm => ({ cuentaCodigo: codigo, concepto: '', debe: 0, haber: 0 });

interface FilaProps {
  idx: number;
  r: RenglonForm;
  cuentas: CuentaContable[];
  puedeQuitar: boolean;
  alCambiar: (idx: number, campo: keyof RenglonForm, val: string | number) => void;
  alQuitar: (idx: number) => void;
}

function FilaRenglonForm({ idx, r, cuentas, puedeQuitar, alCambiar, alQuitar }: FilaProps) {
  const { t } = useIdioma();
  return (
    <div className="flex flex-wrap items-center gap-2 rounded border border-slate-200 bg-slate-50 p-2 text-xs">
      <select
        aria-label={`${t('contabilidad.cuenta')} ${idx + 1}`}
        value={r.cuentaCodigo}
        onChange={(e) => alCambiar(idx, 'cuentaCodigo', e.target.value)}
        className="w-56 rounded border border-slate-300 bg-white p-1"
      >
        {cuentas.map((c) => (<option key={c.codigo} value={c.codigo}>{c.codigo} - {c.nombre}</option>))}
      </select>
      <input
        aria-label={`${t('contabilidad.concepto')} ${idx + 1}`}
        placeholder={t('contabilidad.concepto')}
        value={r.concepto}
        onChange={(e) => alCambiar(idx, 'concepto', e.target.value)}
        className="flex-1 rounded border border-slate-300 p-1"
      />
      <input
        aria-label={`${t('contabilidad.debe')} ${idx + 1}`}
        type="number"
        step="0.01"
        min="0"
        placeholder="Debe"
        value={r.debe || ''}
        onChange={(e) => alCambiar(idx, 'debe', Number(e.target.value))}
        className="w-24 rounded border border-slate-300 p-1 text-right"
        title="Ej. 350.00"
      />
      <input
        aria-label={`${t('contabilidad.haber')} ${idx + 1}`}
        type="number"
        step="0.01"
        min="0"
        placeholder="Haber"
        value={r.haber || ''}
        onChange={(e) => alCambiar(idx, 'haber', Number(e.target.value))}
        className="w-24 rounded border border-slate-300 p-1 text-right"
        title="Ej. 350.00"
      />
      {puedeQuitar && (
        <button type="button" onClick={() => alQuitar(idx)} className="text-red-600 hover:text-red-800" aria-label={t('comun.quitar')}>✖</button>
      )}
    </div>
  );
}

function ResumenPartidaDoble({ totalDebe, totalHaber, cuadrado, diferencia }: { totalDebe: number; totalHaber: number; cuadrado: boolean; diferencia: number }) {
  const { t } = useIdioma();
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between rounded bg-slate-100 p-3 text-sm">
      <div className="flex gap-4 font-mono font-medium">
        <span>{t('contabilidad.totalDebe')}: {bolivianos(totalDebe)} Bs.</span>
        <span>{t('contabilidad.totalHaber')}: {bolivianos(totalHaber)} Bs.</span>
      </div>
      <div>
        {cuadrado ? (
          <span className="inline-flex items-center gap-1 font-bold text-emerald">
            <span>✔</span> <span>{t('contabilidad.cuadrado')}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 font-bold text-red-600">
            <span>✖</span> <span>{t('contabilidad.descuadrado')} ({bolivianos(diferencia)} Bs.)</span>
          </span>
        )}
      </div>
    </div>
  );
}

interface CabeceraProps {
  tipo: TipoComprobante;
  fecha: string;
  glosa: string;
  alTipo: (t: TipoComprobante) => void;
  alFecha: (f: string) => void;
  alGlosa: (g: string) => void;
}

function CabeceraComprobanteForm({ tipo, fecha, glosa, alTipo, alFecha, alGlosa }: CabeceraProps) {
  const { t } = useIdioma();
  return (
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div>
        <label htmlFor="comp-tipo" className="mb-1 block text-xs font-medium">{t('contabilidad.tipo')}</label>
        <select id="comp-tipo" value={tipo} onChange={(e) => alTipo(e.target.value as TipoComprobante)} className={estiloCampo}>
          <option value="INGRESO">{t('contabilidad.tipoIngreso')}</option>
          <option value="EGRESO">{t('contabilidad.tipoEgreso')}</option>
          <option value="TRASPASO">{t('contabilidad.tipoTraspaso')}</option>
        </select>
      </div>
      <div>
        <label htmlFor="comp-fecha" className="mb-1 block text-xs font-medium">{t('contabilidad.fecha')}</label>
        <input id="comp-fecha" type="date" required value={fecha} onChange={(e) => alFecha(e.target.value)} className={estiloCampo} />
      </div>
      <div>
        <label htmlFor="comp-glosa" className="mb-1 block text-xs font-medium">
          {t('contabilidad.glosa')} <span className="text-[10px] text-slate-400 font-normal">(ej. Pago de servicios básicos mes noviembre)</span>
        </label>
        <input id="comp-glosa" required minLength={5} value={glosa} onChange={(e) => alGlosa(e.target.value)} className={estiloCampo} placeholder="Pago de servicios..." />
      </div>
    </div>
  );
}

interface ListaRenglonesProps {
  renglones: RenglonForm[];
  cuentas: CuentaContable[];
  alAgregar: () => void;
  alCambiar: (idx: number, campo: keyof RenglonForm, val: string | number) => void;
  alQuitar: (idx: number) => void;
}

function ListaRenglonesForm({ renglones, cuentas, alAgregar, alCambiar, alQuitar }: ListaRenglonesProps) {
  const { t } = useIdioma();
  return (
    <div className="mt-5 space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-slate-700">{t('contabilidad.asientos')}</h4>
        <button type="button" onClick={alAgregar} className="text-xs font-bold text-cobalt hover:underline">+ {t('contabilidad.agregarRenglon')}</button>
      </div>
      {renglones.map((r, idx) => (
        <FilaRenglonForm
          key={idx}
          idx={idx}
          r={r}
          cuentas={cuentas}
          puedeQuitar={renglones.length > 2}
          alCambiar={alCambiar}
          alQuitar={alQuitar}
        />
      ))}
    </div>
  );
}

export function CrearComprobanteModal({ gestionId, cuentasImputables, alCerrar, alGuardar }: Props) {
  const { t } = useIdioma();
  const [tipo, setTipo] = useState<TipoComprobante>('TRASPASO');
  const [fecha, setFecha] = useState(new Date().toISOString().slice(0, 10));
  const [glosa, setGlosa] = useState('');
  const [renglones, setRenglones] = useState<RenglonForm[]>([
    renglonVacio(cuentasImputables[0]?.codigo ?? ''),
    renglonVacio(cuentasImputables[1]?.codigo ?? ''),
  ]);
  const [error, setError] = useState<string | null>(null);

  const totalDebe = renglones.reduce((acc, r) => acc + (Number(r.debe) || 0), 0);
  const totalHaber = renglones.reduce((acc, r) => acc + (Number(r.haber) || 0), 0);
  const diferencia = Math.abs(totalDebe - totalHaber);
  const cuadrado = diferencia < 0.005 && totalDebe > 0;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!cuadrado) return setError(t('contabilidad.errorDescuadre'));
    try {
      setError(null);
      await crearComprobante({
        tipo,
        gestionId,
        fecha,
        glosa: glosa.trim(),
        detalles: renglones.map((r) => ({
          cuentaCodigo: r.cuentaCodigo,
          concepto: r.concepto.trim() || glosa.trim(),
          debe: Number(r.debe) || 0,
          haber: Number(r.haber) || 0,
        })),
      });
      alGuardar();
    } catch (err) {
      setError(textoError(err));
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={t('contabilidad.nuevoComprobante')} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form onSubmit={enviar} className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded bg-white p-6 shadow-xl">
        <h3 className="text-lg font-bold text-slate-800">{t('contabilidad.nuevoComprobante')}</h3>
        {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{error}</p>}
        <CabeceraComprobanteForm tipo={tipo} fecha={fecha} glosa={glosa} alTipo={setTipo} alFecha={setFecha} alGlosa={setGlosa} />
        <ListaRenglonesForm
          renglones={renglones}
          cuentas={cuentasImputables}
          alAgregar={() => setRenglones([...renglones, renglonVacio(cuentasImputables[0]?.codigo ?? '')])}
          alCambiar={(i, campo, val) => setRenglones(renglones.map((it, k) => (k === i ? { ...it, [campo]: val } : it)))}
          alQuitar={(i) => setRenglones(renglones.filter((_, k) => k !== i))}
        />
        <ResumenPartidaDoble totalDebe={totalDebe} totalHaber={totalHaber} cuadrado={cuadrado} diferencia={diferencia} />
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={alCerrar} className="rounded border px-4 py-2 text-sm">{t('comun.cancelar')}</button>
          <button type="submit" disabled={!cuadrado} className="rounded bg-cobalt px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{t('comun.guardar')}</button>
        </div>
      </form>
    </div>
  );
}
