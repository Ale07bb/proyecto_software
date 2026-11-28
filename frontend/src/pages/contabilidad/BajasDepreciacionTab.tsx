import { useState } from 'react';
import {
  procesarBajaPorVencimiento,
  procesarDepreciacionMensual,
  type LoteBajaPayload,
  type ActaNotarialDestruccion,
  type DepreciacionActivoResponse,
} from '@/api/contabilidad';
import { bolivianos } from '@/utils/formato';
import { ModalActaNotarial } from './ModalActaNotarial';

const LOTES_EJEMPLO: LoteBajaPayload[] = [
  {
    medicamentoId: 1,
    codigoMedicamento: 'MED-AMX-500',
    nombreMedicamento: 'Amoxicilina 500mg (Caja 30 cápsulas)',
    nroLote: 'LOT-AMX-2024-08',
    fechaVencimiento: '2026-10-15',
    cantidad: 15,
    costoUnitario: 28.5,
  },
  {
    medicamentoId: 2,
    codigoMedicamento: 'MED-IBU-400',
    nombreMedicamento: 'Ibuprofeno 400mg (Blister 20 comp.)',
    nroLote: 'LOT-IBU-2024-09',
    fechaVencimiento: '2026-10-31',
    cantidad: 20,
    costoUnitario: 14.0,
  },
];

interface FilaLoteProps {
  l: LoteBajaPayload;
  idx: number;
  onCambiarCantidad: (idx: number, c: number) => void;
  onEliminarLote: (idx: number) => void;
}

function FilaEdicionLote({ l, idx, onCambiarCantidad, onEliminarLote }: FilaLoteProps) {
  return (
    <tr key={l.nroLote}>
      <td className="py-2 px-3 text-slate-800 font-medium">{l.nombreMedicamento}</td>
      <td className="py-2 px-2 font-mono text-slate-600">{l.nroLote}</td>
      <td className="py-2 px-2 text-center text-red-600 font-semibold">{l.fechaVencimiento}</td>
      <td className="py-2 px-2 text-right">
        <input
          type="number"
          min="1"
          value={l.cantidad}
          onChange={(e) => onCambiarCantidad(idx, Number(e.target.value))}
          className="w-16 rounded border border-slate-300 p-1 text-right text-xs"
        />
      </td>
      <td className="py-2 px-3 text-right">{bolivianos(l.costoUnitario)}</td>
      <td className="py-2 px-3 text-right font-bold text-slate-800">{bolivianos(l.cantidad * l.costoUnitario)}</td>
      <td className="py-2 px-2 text-center">
        <button
          type="button"
          title="Eliminar lote"
          onClick={() => onEliminarLote(idx)}
          className="text-slate-400 hover:text-red-600 font-bold text-xs"
        >
          ✕
        </button>
      </td>
    </tr>
  );
}

function TablaEdicionLotesBaja({
  lotes,
  total,
  onCambiarCantidad,
  onEliminarLote,
  onAgregarLote,
}: {
  lotes: LoteBajaPayload[];
  total: number;
  onCambiarCantidad: (idx: number, cantidad: number) => void;
  onEliminarLote: (idx: number) => void;
  onAgregarLote: () => void;
}) {
  return (
    <div className="space-y-2">
      <div className="border border-slate-200 rounded overflow-hidden">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-slate-50 text-slate-600 font-semibold">
            <tr>
              <th className="py-2 px-3 text-left">Fármaco</th>
              <th className="py-2 px-2 text-left">Lote</th>
              <th className="py-2 px-2 text-center">Vencimiento</th>
              <th className="py-2 px-2 text-right">Cant.</th>
              <th className="py-2 px-3 text-right">Costo Unit.</th>
              <th className="py-2 px-3 text-right">Total Bs.</th>
              <th className="py-2 px-2 text-center w-8"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lotes.map((l, idx) => (
              <FilaEdicionLote key={l.nroLote} l={l} idx={idx} onCambiarCantidad={onCambiarCantidad} onEliminarLote={onEliminarLote} />
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-50 font-bold border-t border-slate-200">
              <td colSpan={5} className="py-2 px-3 text-right text-slate-700">TOTAL PÉRDIDA CONTABLE (Bs.):</td>
              <td className="py-2 px-3 text-right text-red-700">{bolivianos(total)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="flex justify-between items-center text-xs">
        <button type="button" onClick={onAgregarLote} className="rounded border border-dashed border-slate-300 px-3 py-1 font-semibold text-slate-600 hover:bg-slate-50">
          + Agregar Lote Vencido
        </button>
        <span className="text-slate-400">{lotes.length} lote(s) en lista</span>
      </div>
    </div>
  );
}

interface CamposNotarioProps {
  notarioNombre: string;
  setNotarioNombre: (s: string) => void;
  notarioNumero: string;
  setNotarioNumero: (s: string) => void;
  motivo: string;
  setMotivo: (s: string) => void;
}

function CamposNotarioMotivo({ notarioNombre, setNotarioNombre, notarioNumero, setNotarioNumero, motivo, setMotivo }: CamposNotarioProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
      <div>
        <label className="font-semibold text-slate-700">Notario de Fe Pública</label>
        <input type="text" value={notarioNombre} onChange={(e) => setNotarioNombre(e.target.value)} className="mt-1 w-full rounded border border-slate-300 p-2 text-xs" />
      </div>
      <div>
        <label className="font-semibold text-slate-700">N° Notaría</label>
        <input type="text" value={notarioNumero} onChange={(e) => setNotarioNumero(e.target.value)} className="mt-1 w-full rounded border border-slate-300 p-2 text-xs" />
      </div>
      <div className="sm:col-span-2">
        <label className="font-semibold text-slate-700">Motivo Legal del Descargo</label>
        <input type="text" value={motivo} onChange={(e) => setMotivo(e.target.value)} className="mt-1 w-full rounded border border-slate-300 p-2 text-xs" />
      </div>
    </div>
  );
}

function SeccionBajaVencimiento({ onBajaProcesada }: { onBajaProcesada: (acta: ActaNotarialDestruccion) => void }) {
  const [notarioNombre, setNotarioNombre] = useState('Dr. Carlos E. Morales Justiniano');
  const [notarioNumero, setNotarioNumero] = useState('42');
  const [motivo, setMotivo] = useState('Caducidad de lote farmacéutico por expiración de vida útil según FEFO');
  const [lotes, setLotes] = useState<LoteBajaPayload[]>(LOTES_EJEMPLO);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const costoTotalLotes = lotes.reduce((acc, l) => acc + l.cantidad * l.costoUnitario, 0);

  const agregarLoteVencido = () => {
    const num = lotes.length + 1;
    setLotes((prev) => [...prev, {
      medicamentoId: num + 10, codigoMedicamento: `MED-VENC-${String(num).padStart(3, '0')}`,
      nombreMedicamento: 'Lote Caducado Adicional', nroLote: `LOT-CAD-2024-${String(num).padStart(2, '0')}`,
      fechaVencimiento: '2026-10-31', cantidad: 10, costoUnitario: 15.0,
    }]);
  };

  const ejecutarBaja = async () => {
    setProcesando(true);
    setError(null);
    try {
      const res = await procesarBajaPorVencimiento({ sucursalId: 1, notarioNombre, notarioNumero, motivo, lotes });
      onBajaProcesada(res.acta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al procesar baja');
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="border-b border-slate-100 pb-3">
        <h3 className="text-base font-bold text-slate-800">1. Asistente de Bajas por Vencimiento (D.S. 24051 Art. 30)</h3>
        <p className="text-xs text-slate-500">Descargo contable de medicamentos caducados con emisión de Acta Notarial para deducibilidad del IUE</p>
      </div>

      <CamposNotarioMotivo notarioNombre={notarioNombre} setNotarioNombre={setNotarioNombre} notarioNumero={notarioNumero} setNotarioNumero={setNotarioNumero} motivo={motivo} setMotivo={setMotivo} />

      <TablaEdicionLotesBaja
        lotes={lotes}
        total={costoTotalLotes}
        onCambiarCantidad={(idx, cant) => setLotes((prev) => prev.map((item, i) => (i === idx ? { ...item, cantidad: cant } : item)))}
        onEliminarLote={(idx) => setLotes((prev) => prev.filter((_, i) => i !== idx))}
        onAgregarLote={agregarLoteVencido}
      />

      {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

      <div className="flex justify-end">
        <button type="button" onClick={ejecutarBaja} disabled={procesando || lotes.length === 0} className="rounded bg-red-600 hover:bg-red-700 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white shadow">
          {procesando ? 'Procesando Asiento y Acta...' : '⚖ Procesar Baja y Emitir Acta Notarial'}
        </button>
      </div>
    </div>
  );
}

function SeccionDepreciacionActivos() {
  const [periodo, setPeriodo] = useState('2026-11');
  const [valorActivo, setValorActivo] = useState(48000);
  const [resultado, setResultado] = useState<DepreciacionActivoResponse | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ejecutarDepreciacion = async () => {
    setProcesando(true);
    setError(null);
    try {
      const res = await procesarDepreciacionMensual({ sucursalId: 1, periodo, valorActivo });
      setResultado(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al procesar depreciación');
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="border-b border-slate-100 pb-3">
        <h3 className="text-base font-bold text-slate-800">2. Depreciación de Activos Fijos en Línea Recta (D.S. 24051 Art. 22)</h3>
        <p className="text-xs text-slate-500">Registro mensual de depreciación de Equipos de Computación y Servidores (25% anual / 48 meses)</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <label className="font-semibold text-slate-700">Período Contable</label>
          <input type="month" value={periodo} onChange={(e) => setPeriodo(e.target.value)} className="mt-1 w-full rounded border border-slate-300 p-2 text-xs" />
        </div>
        <div>
          <label className="font-semibold text-slate-700">Valor Histórico de Activos (Bs.)</label>
          <input type="number" step="1000" value={valorActivo} onChange={(e) => setValorActivo(Number(e.target.value))} className="mt-1 w-full rounded border border-slate-300 p-2 text-xs" />
        </div>
      </div>

      <div className="rounded border border-blue-200 bg-blue-50/50 p-3 text-xs space-y-1">
        <p className="font-semibold text-cobalt">Parámetros Legales D.S. 24051:</p>
        <p>Alícuota Anual: 25.0% · Vida Útil: 48 meses · Cuota Mensual Estimada: <span className="font-bold text-slate-800">{bolivianos(Math.round(valorActivo / 48))} Bs.</span></p>
        <p className="text-slate-500">Cuentas: Débito 5.2.1.07 Depreciación Gasto / Crédito 1.2.1.02 Depreciación Acumulada</p>
      </div>

      {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}

      {resultado && (
        <div className="rounded border border-emerald-200 bg-emerald/10 p-3 text-xs text-slate-800 space-y-1">
          <p className="font-bold text-emerald">✔ Comprobante de Traspaso Generado Exitosamente</p>
          <p>N° Comprobante: <span className="font-mono font-bold text-cobalt">{resultado.nroComprobante}</span> (ID: {resultado.asientoId})</p>
          <p>Cuota Mensual Contabilizada: <span className="font-bold">{bolivianos(resultado.cuotaMensualDepreciacion)} Bs.</span></p>
        </div>
      )}

      <div className="flex justify-end">
        <button type="button" onClick={ejecutarDepreciacion} disabled={procesando} className="rounded bg-cobalt hover:bg-blue-700 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white shadow">
          {procesando ? 'Contabilizando Depreciación...' : '📉 Calcular y Contabilizar Depreciación Mensual'}
        </button>
      </div>
    </div>
  );
}

export function BajasDepreciacionTab() {
  const [actaVisualizada, setActaVisualizada] = useState<ActaNotarialDestruccion | null>(null);

  return (
    <div className="space-y-6">
      <SeccionBajaVencimiento onBajaProcesada={(acta) => setActaVisualizada(acta)} />
      <SeccionDepreciacionActivos />
      {actaVisualizada && (
        <ModalActaNotarial acta={actaVisualizada} alCerrar={() => setActaVisualizada(null)} />
      )}
    </div>
  );
}
