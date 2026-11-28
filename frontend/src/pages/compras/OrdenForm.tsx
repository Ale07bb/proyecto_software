import { useState, type FormEvent } from 'react';
import { crearOrden, listarProveedores } from '@/api/compras';
import { listarMedicamentos, type Medicamento } from '@/api/inventario';
import { listarSucursales } from '@/api/sistema';
import { textoError } from '@/api/client';
import type { MensajeAviso } from '@/components/Aviso';
import { Campo, estiloCampo } from '@/components/Campo';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos } from '@/utils/formato';

interface Linea {
  medicamentoId: number;
  cantidad: number;
  costoUnitario: number;
}

interface Props {
  sucursalInicial: number;
  alTerminar: (mensaje: MensajeAviso) => void;
  alCancelar: () => void;
}

const LINEA_NUEVA: Linea = { medicamentoId: 0, cantidad: 1, costoUnitario: 0 };
const primerId = (lista: { id: number }[] | null): number => lista?.[0]?.id ?? 0;

interface LineaProps {
  numero: number;
  linea: Linea;
  medicamentos: Medicamento[];
  alCambiar: (cambios: Partial<Linea>) => void;
  alQuitar?: () => void;
}

function FilaLinea({ numero, linea, medicamentos, alCambiar, alQuitar }: LineaProps) {
  const { t } = useIdioma();
  const etiqueta = (clave: 'comun.medicamento' | 'comun.cantidad' | 'compras.costo') => `${t(clave)} ${numero}`;
  return (
    <div className="grid items-end gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
      <select aria-label={etiqueta('comun.medicamento')} className={estiloCampo} value={linea.medicamentoId || primerId(medicamentos)} onChange={(e) => alCambiar({ medicamentoId: Number(e.target.value) })}>
        {medicamentos.map((m) => <option key={m.id} value={m.id}>{m.nombreComercial} — {m.concentracion}</option>)}
      </select>
      <input aria-label={etiqueta('comun.cantidad')} className={estiloCampo} type="number" required min="1" max="1000000" value={linea.cantidad} onChange={(e) => alCambiar({ cantidad: Number(e.target.value) })} />
      <input aria-label={etiqueta('compras.costo')} className={estiloCampo} type="number" required min="0.01" max="1000000" step="0.01" value={linea.costoUnitario} onChange={(e) => alCambiar({ costoUnitario: Number(e.target.value) })} />
      {alQuitar ? <button type="button" className="rounded border border-slate-400 px-3 py-2" onClick={alQuitar}>{t('compras.quitar')}</button> : <span />}
    </div>
  );
}

/** Nueva orden de compra (RF-12): un proveedor, una sucursal de destino y uno o mas productos con su costo. */
export function OrdenForm({ sucursalInicial, alTerminar, alCancelar }: Props) {
  const { t } = useIdioma();
  const proveedores = useDatos(() => listarProveedores(), []);
  const sucursales = useDatos(() => listarSucursales(), []);
  const medicamentos = useDatos(() => listarMedicamentos(undefined, 'ACTIVO'), []);
  const [proveedorId, setProveedorId] = useState(0);
  const [sucursalId, setSucursalId] = useState(sucursalInicial);
  const [lineas, setLineas] = useState<Linea[]>([LINEA_NUEVA]);
  const activos = (proveedores.datos ?? []).filter((p) => p.estado === 'ACTIVO');
  const cambiarLinea = (i: number, cambios: Partial<Linea>) => setLineas(lineas.map((l, pos) => (pos === i ? { ...l, ...cambios } : l)));
  const total = lineas.reduce((suma, l) => suma + l.cantidad * l.costoUnitario, 0);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const items = lineas.map((l) => ({ ...l, medicamentoId: l.medicamentoId || primerId(medicamentos.datos) }));
    try {
      await crearOrden({ proveedorId: proveedorId || primerId(activos), sucursalId, items });
      alTerminar({ tipo: 'ok', texto: t('compras.creada') });
    } catch (err) {
      alTerminar({ tipo: 'error', texto: textoError(err) });
    }
  };

  if (proveedores.datos && activos.length === 0) return <p role="alert">{t('compras.sinProveedores')}</p>;
  return (
    <form onSubmit={(e) => void enviar(e)} aria-label={t('compras.nueva')} className="space-y-3 rounded-lg bg-white p-4 shadow">
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo id="oc-prov" etiqueta={t('compras.proveedor')}>
          {(p) => <select {...p} value={proveedorId || primerId(activos)} onChange={(e) => setProveedorId(Number(e.target.value))}>{activos.map((x) => <option key={x.id} value={x.id}>{x.razonSocial}</option>)}</select>}
        </Campo>
        <Campo id="oc-suc" etiqueta={t('compras.destino')}>
          {(p) => <select {...p} value={sucursalId} onChange={(e) => setSucursalId(Number(e.target.value))}>{(sucursales.datos ?? []).map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select>}
        </Campo>
      </div>
      {lineas.map((l, i) => (
        <FilaLinea key={i} numero={i + 1} linea={l} medicamentos={medicamentos.datos ?? []} alCambiar={(c) => cambiarLinea(i, c)} alQuitar={lineas.length > 1 ? () => setLineas(lineas.filter((_, pos) => pos !== i)) : undefined} />
      ))}
      <button type="button" className="underline" onClick={() => setLineas([...lineas, LINEA_NUEVA])}>{t('compras.agregar')}</button>
      <p className="text-sm font-semibold">{t('compras.total')}: {bolivianos(total)}</p>
      <div className="flex gap-2">
        <button type="submit" className="rounded bg-cobalt px-4 py-2 font-semibold text-white">{t('compras.crear')}</button>
        <button type="button" onClick={alCancelar} className="rounded border border-slate-400 px-4 py-2">{t('comun.cancelar')}</button>
      </div>
    </form>
  );
}
