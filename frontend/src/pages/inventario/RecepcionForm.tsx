import { useState, useEffect, type FormEvent } from 'react';
import { listarMedicamentos } from '@/api/inventario';
import { Campo } from '@/components/Campo';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import {
  calcularDatosSugeridos,
  enviarRecepcionLote,
  fechaMinima6Meses,
  INICIAL_RECEPCION,
  type FormularioRecepcion,
} from './recepcion-helpers';

interface Props {
  sucursalId: number;
  alTerminar: (mensaje: { tipo: 'ok' | 'error'; texto: string }) => void;
  alCancelar: () => void;
}

function AccionesRecepcion({ alCancelar, cancelarTexto, recibirTexto }: { alCancelar: () => void; cancelarTexto: string; recibirTexto: string }) {
  return (
    <div className="flex justify-end gap-3 sm:col-span-2 lg:col-span-3">
      <button type="button" onClick={alCancelar} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">{cancelarTexto}</button>
      <button type="submit" className="rounded-lg bg-primary-orange px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-orange-600">{recibirTexto}</button>
    </div>
  );
}

export function RecepcionForm({ sucursalId, alTerminar, alCancelar }: Props) {
  const { t } = useIdioma();
  const medicamentos = useDatos(() => listarMedicamentos(undefined, 'ACTIVO'), []);
  const [d, setD] = useState<FormularioRecepcion>(INICIAL_RECEPCION);

  useEffect(() => {
    const fn = (e: KeyboardEvent) => { if (e.key === 'Escape') alCancelar(); };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [alCancelar]);

  const cambiar = (campo: keyof FormularioRecepcion, num = false) => (e: { target: { value: string } }) =>
    setD({ ...d, [campo]: num ? Number(e.target.value) : e.target.value });

  const autocompletar = () => {
    const medId = d.medicamentoId || (medicamentos.datos?.[0]?.id ?? 0);
    const med = medicamentos.datos?.find((m) => m.id === medId);
    if (!med) return;
    const s = calcularDatosSugeridos(med);
    setD((act) => ({ ...act, medicamentoId: med.id, numeroLote: s.numeroLote ?? '', fechaFabricacion: s.fechaFabricacion ?? '', fechaVencimiento: s.fechaVencimiento ?? '', costoUnitario: s.costoUnitario ?? 0, cantidad: s.cantidad ?? 50 }));
  };

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    const fallbackId = medicamentos.datos?.[0]?.id ?? 0;
    void enviarRecepcionLote(d, { medId: fallbackId, sucursalId, mensajeOk: t('inventario.recibido'), alTerminar });
  };

  return (
    <form noValidate onSubmit={enviar} aria-label={t('inventario.recibir')} className="grid gap-4 rounded-xl border border-border-clean bg-surface p-6 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2 lg:col-span-3">
        <p className="text-sm text-slate-600">{t('inventario.reglaSeisMeses')}</p>
        <button type="button" onClick={autocompletar} className="rounded-lg border border-emerald-600 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100">
          ✨ Sugerir datos de lote (Demostración)
        </button>
      </div>
      <Campo id="r-med" etiqueta={t('comun.medicamento')}>
        {(p) => (
          <select {...p} value={d.medicamentoId || (medicamentos.datos?.[0]?.id ?? 0)} onChange={cambiar('medicamentoId', true)} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none">
            {(medicamentos.datos ?? []).map((m) => <option key={m.id} value={m.id}>{m.nombreComercial} — {m.concentracion}</option>)}
          </select>
        )}
      </Campo>
      <Campo id="r-lote" etiqueta={t('inventario.lote')}>
        {(p) => <input {...p} required maxLength={40} placeholder="Ej. L2026-045" value={d.numeroLote} onChange={cambiar('numeroLote')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
      </Campo>
      <Campo id="r-cant" etiqueta={t('comun.cantidad')}>
        {(p) => <input {...p} type="number" required min="1" max="1000000" placeholder="Ej. 50" value={d.cantidad} onChange={cambiar('cantidad', true)} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
      </Campo>
      <Campo id="r-fab" etiqueta={t('inventario.fabricacion')}>
        {(p) => <input {...p} type="date" required value={d.fechaFabricacion} onChange={cambiar('fechaFabricacion')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
      </Campo>
      <Campo id="r-ven" etiqueta={t('inventario.vencimiento')}>
        {(p) => <input {...p} type="date" required min={fechaMinima6Meses()} value={d.fechaVencimiento} onChange={cambiar('fechaVencimiento')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
      </Campo>
      <Campo id="r-costo" etiqueta={t('inventario.costo')}>
        {(p) => <input {...p} type="number" step="0.01" min="0" placeholder="Ej. 8.50" value={d.costoUnitario} onChange={cambiar('costoUnitario', true)} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
      </Campo>
      <AccionesRecepcion alCancelar={alCancelar} cancelarTexto={t('comun.cancelar')} recibirTexto={t('inventario.recibir')} />
    </form>
  );
}
