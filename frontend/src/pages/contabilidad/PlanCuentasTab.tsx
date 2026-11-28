import { useState, type FormEvent } from 'react';
import { crearCuenta, type CuentaContable, type TipoCuenta } from '@/api/contabilidad';
import { textoError } from '@/api/client';
import { estiloCampo } from '@/components/Campo';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { DrillDownMayorModal } from './DrillDownMayorModal';

interface Props {
  cuentas: CuentaContable[];
  alActualizar: () => void;
  puedeGestionar: boolean;
}

interface ModalProps {
  alCerrar: () => void;
  alGuardar: () => void;
}

interface FormCuentaProps {
  tipo: TipoCuenta;
  nivel: number;
  codigoPadre: string;
  imputable: boolean;
  alTipo: (t: TipoCuenta) => void;
  alNivel: (n: number) => void;
  alPadre: (p: string) => void;
  alImputable: (i: boolean) => void;
}

function FormDetalleCuenta({ tipo, nivel, codigoPadre, imputable, alTipo, alNivel, alPadre, alImputable }: FormCuentaProps) {
  const { t } = useIdioma();
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="cta-tipo" className="mb-1 block text-xs font-medium">{t('contabilidad.tipo')}</label>
          <select id="cta-tipo" value={tipo} onChange={(e) => alTipo(e.target.value as TipoCuenta)} className={estiloCampo}>
            <option value="ACTIVO">ACTIVO</option>
            <option value="PASIVO">PASIVO</option>
            <option value="PATRIMONIO">PATRIMONIO</option>
            <option value="INGRESO">INGRESO</option>
            <option value="EGRESO">EGRESO</option>
          </select>
        </div>
        <div>
          <label htmlFor="cta-niv" className="mb-1 block text-xs font-medium">{t('contabilidad.nivel')}</label>
          <input id="cta-niv" type="number" min={1} max={5} value={nivel} onChange={(e) => alNivel(Number(e.target.value))} className={estiloCampo} />
        </div>
      </div>
      <div>
        <label htmlFor="cta-padre" className="mb-1 block text-xs font-medium">{t('contabilidad.codigoPadre')}</label>
        <input id="cta-padre" value={codigoPadre} onChange={(e) => alPadre(e.target.value)} className={estiloCampo} placeholder="1.1.1.01" />
      </div>
      <label className="flex items-center gap-2 pt-1 text-sm">
        <input type="checkbox" checked={imputable} onChange={(e) => alImputable(e.target.checked)} className="h-4 w-4" />
        <span>{t('contabilidad.esImputable')}</span>
      </label>
    </>
  );
}

function ModalNuevaCuenta({ alCerrar, alGuardar }: ModalProps) {
  const { t } = useIdioma();
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<TipoCuenta>('ACTIVO');
  const [nivel, setNivel] = useState(5);
  const [codigoPadre, setCodigoPadre] = useState('');
  const [imputable, setImputable] = useState(true);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    try {
      setErrorForm(null);
      await crearCuenta({
        codigo: codigo.trim(),
        nombre: nombre.trim(),
        tipo,
        nivel: Number(nivel),
        codigoPadre: codigoPadre.trim() || undefined,
        imputable,
      });
      alGuardar();
    } catch (err) {
      setErrorForm(textoError(err));
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={t('contabilidad.nuevaCuenta')} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form onSubmit={enviar} className="w-full max-w-md space-y-3 rounded bg-white p-6 shadow-xl">
        <h3 className="text-lg font-bold text-slate-800">{t('contabilidad.nuevaCuenta')}</h3>
        {errorForm && <p role="alert" className="text-sm font-medium text-red-600">{errorForm}</p>}
        <div>
          <label htmlFor="cta-cod" className="mb-1 block text-xs font-medium">{t('contabilidad.codigo')}</label>
          <input id="cta-cod" required value={codigo} onChange={(e) => setCodigo(e.target.value)} className={estiloCampo} placeholder="1.1.1.01.002" />
        </div>
        <div>
          <label htmlFor="cta-nom" className="mb-1 block text-xs font-medium">{t('contabilidad.nombreCuenta')}</label>
          <input id="cta-nom" required value={nombre} onChange={(e) => setNombre(e.target.value)} className={estiloCampo} placeholder="Banco Unión MN" />
        </div>
        <FormDetalleCuenta tipo={tipo} nivel={nivel} codigoPadre={codigoPadre} imputable={imputable} alTipo={setTipo} alNivel={setNivel} alPadre={setCodigoPadre} alImputable={setImputable} />
        <div className="flex justify-end gap-2 pt-3">
          <button type="button" onClick={alCerrar} className="rounded border px-4 py-2 text-sm">{t('comun.cancelar')}</button>
          <button type="submit" className="rounded bg-cobalt px-4 py-2 text-sm font-semibold text-white">{t('comun.guardar')}</button>
        </div>
      </form>
    </div>
  );
}

function FilaCuenta({ c, alVerMovimientos }: { c: CuentaContable; alVerMovimientos: (c: CuentaContable) => void }) {
  const { t } = useIdioma();
  return (
    <tr className={c.imputable ? 'hover:bg-slate-50' : 'bg-slate-50/70 font-semibold text-slate-800'}>
      <td className="px-4 py-2 font-mono text-xs">
        {c.imputable ? (
          <button
            type="button"
            onClick={() => alVerMovimientos(c)}
            title="Ver Mayor y Comprobantes de Origen"
            className="text-cobalt hover:underline font-semibold"
          >
            {c.codigo}
          </button>
        ) : (
          c.codigo
        )}
      </td>
      <td className="px-4 py-2" style={{ paddingLeft: `${(c.nivel - 1) * 16 + 16}px` }}>
        {c.imputable ? (
          <button
            type="button"
            onClick={() => alVerMovimientos(c)}
            title="Ver Mayor y Comprobantes de Origen"
            className="text-left hover:text-cobalt hover:underline transition-colors"
          >
            {c.nombre}
          </button>
        ) : (
          c.nombre
        )}
      </td>
      <td className="px-4 py-2">
        <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">{c.tipo}</span>
      </td>
      <td className="px-4 py-2 text-center text-xs">{c.nivel}</td>
      <td className="px-4 py-2 text-center">
        {c.imputable ? (
          <button
            type="button"
            onClick={() => alVerMovimientos(c)}
            title="Ver Mayor y Comprobantes de Origen"
            className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald hover:bg-emerald-100 transition-colors"
          >
            <span>✔</span> <span>{t('contabilidad.si')}</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs text-slate-400">
            <span>—</span> <span>{t('contabilidad.tituloCuenta')}</span>
          </span>
        )}
      </td>
    </tr>
  );
}

function TablaPlanCuentas({ cuentas, alVerMovimientos }: { cuentas: CuentaContable[]; alVerMovimientos: (c: CuentaContable) => void }) {
  const { t } = useIdioma();
  return (
    <div className="overflow-x-auto rounded border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-100 text-slate-700">
          <tr>
            <th className="px-4 py-2">{t('contabilidad.codigo')}</th>
            <th className="px-4 py-2">{t('contabilidad.nombreCuenta')}</th>
            <th className="px-4 py-2">{t('contabilidad.tipo')}</th>
            <th className="px-4 py-2 text-center">{t('contabilidad.nivel')}</th>
            <th className="px-4 py-2 text-center">{t('contabilidad.imputable')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {cuentas.length === 0 ? (
            <tr><td colSpan={5} className="py-6 text-center text-slate-500">{t('contabilidad.sinCuentas')}</td></tr>
          ) : (
            cuentas.map((c) => <FilaCuenta key={c.codigo} c={c} alVerMovimientos={alVerMovimientos} />)
          )}
        </tbody>
      </table>
    </div>
  );
}

export function PlanCuentasTab({ cuentas, alActualizar, puedeGestionar }: Props) {
  const { t } = useIdioma();
  const [filtroTipo, setFiltroTipo] = useState<string>('TODAS');
  const [busqueda, setBusqueda] = useState('');
  const [mostrarModal, setMostrarModal] = useState(false);
  const [cuentaDrillDown, setCuentaDrillDown] = useState<CuentaContable | null>(null);

  const filtradas = cuentas.filter((c) => {
    const coincideTipo = filtroTipo === 'TODAS' || c.tipo === filtroTipo;
    const coincideTexto = c.codigo.includes(busqueda) || c.nombre.toLowerCase().includes(busqueda.toLowerCase());
    return coincideTipo && coincideTexto;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            aria-label={t('contabilidad.buscarCuenta')}
            placeholder={t('contabilidad.buscarCuenta')}
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className={`${estiloCampo} w-64`}
          />
          <select
            aria-label={t('contabilidad.filtrarTipo')}
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value)}
            className={`${estiloCampo} w-44`}
          >
            <option value="TODAS">{t('contabilidad.todasLasCuentas')}</option>
            <option value="ACTIVO">1 - ACTIVO</option>
            <option value="PASIVO">2 - PASIVO</option>
            <option value="PATRIMONIO">3 - PATRIMONIO</option>
            <option value="INGRESO">4 - INGRESO</option>
            <option value="EGRESO">5 - EGRESO</option>
          </select>
        </div>
        {puedeGestionar && (
          <button type="button" onClick={() => setMostrarModal(true)} className="rounded bg-cobalt px-4 py-2 font-semibold text-white shadow hover:bg-blue-700">
            + {t('contabilidad.nuevaCuenta')}
          </button>
        )}
      </div>
      <TablaPlanCuentas cuentas={filtradas} alVerMovimientos={(c) => setCuentaDrillDown(c)} />
      {mostrarModal && (
        <ModalNuevaCuenta alCerrar={() => setMostrarModal(false)} alGuardar={() => { setMostrarModal(false); alActualizar(); }} />
      )}
      {cuentaDrillDown && (
        <DrillDownMayorModal cuenta={cuentaDrillDown} alCerrar={() => setCuentaDrillDown(null)} />
      )}
    </div>
  );
}
