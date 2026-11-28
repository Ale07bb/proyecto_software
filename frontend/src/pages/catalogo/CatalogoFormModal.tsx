import { useState, type FormEvent } from 'react';
import type { DatosMedicamento, Medicamento } from '@/api/inventario';
import { Campo } from '@/components/Campo';
import { useIdioma } from '@/i18n/IdiomaProvider';

const VACIO: DatosMedicamento = {
  codigoBarras: '', nombreComercial: '', principioActivo: '', concentracion: '', formaFarmaceutica: '',
  precioVentaBase: 0, stockMinimo: 0, puntoReorden: 0, registroSanitario: null,
};

interface Props {
  inicial: Medicamento | null;
  alGuardar: (datos: DatosMedicamento) => Promise<void>;
  alCancelar: () => void;
}

export function CatalogoFormModal({ inicial, alGuardar, alCancelar }: Props) {
  const { t } = useIdioma();
  const [d, setD] = useState<DatosMedicamento>(inicial ?? VACIO);
  const texto = (campo: keyof DatosMedicamento) => (e: { target: { value: string } }) => setD({ ...d, [campo]: e.target.value });
  const numero = (campo: keyof DatosMedicamento) => (e: { target: { value: string } }) => setD({ ...d, [campo]: Number(e.target.value) });

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    void alGuardar({ ...d, registroSanitario: d.registroSanitario || null });
  };

  return (
    <div className="rounded-xl border border-border-clean bg-surface p-6 shadow-sm">
      <h2 className="mb-4 text-base font-bold text-slate-900">{inicial ? t('catalogo.editar') : t('catalogo.nuevo')}</h2>
      <form onSubmit={enviar} aria-label={inicial ? t('catalogo.editar') : t('catalogo.nuevo')} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Campo id="m-codigo" etiqueta={t('catalogo.codigo')}>
          {(p) => <input {...p} required disabled={inicial !== null} placeholder="Ej. 7701000099" value={d.codigoBarras} onChange={texto('codigoBarras')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
        </Campo>
        <Campo id="m-nombre" etiqueta={t('catalogo.nombre')}>
          {(p) => <input {...p} required placeholder="Ej. Ibuprofeno Inti" value={d.nombreComercial} onChange={texto('nombreComercial')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
        </Campo>
        <Campo id="m-principio" etiqueta={t('catalogo.principio')}>
          {(p) => <input {...p} required placeholder="Ej. Ibuprofeno" value={d.principioActivo} onChange={texto('principioActivo')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
        </Campo>
        <Campo id="m-conc" etiqueta={t('catalogo.concentracion')}>
          {(p) => <input {...p} required placeholder="Ej. 400 mg" value={d.concentracion} onChange={texto('concentracion')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
        </Campo>
        <Campo id="m-forma" etiqueta={t('catalogo.forma')}>
          {(p) => <input {...p} required placeholder="Ej. Tableta" value={d.formaFarmaceutica} onChange={texto('formaFarmaceutica')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
        </Campo>
        <Campo id="m-precio" etiqueta={t('catalogo.precio')}>
          {(p) => <input {...p} type="number" required min="0.01" step="0.01" placeholder="Ej. 12.50" value={d.precioVentaBase} onChange={numero('precioVentaBase')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
        </Campo>
        <Campo id="m-min" etiqueta={t('catalogo.minimo')}>
          {(p) => <input {...p} type="number" required min="0" placeholder="Ej. 10" value={d.stockMinimo} onChange={numero('stockMinimo')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
        </Campo>
        <Campo id="m-reorden" etiqueta={t('catalogo.reorden')}>
          {(p) => <input {...p} type="number" required min={d.stockMinimo} placeholder="Ej. 20" value={d.puntoReorden} onChange={numero('puntoReorden')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
        </Campo>
        <Campo id="m-registro" etiqueta={t('catalogo.registro')}>
          {(p) => <input {...p} placeholder="Ej. II-54321/2026" value={d.registroSanitario ?? ''} onChange={texto('registroSanitario')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
        </Campo>
        <div className="flex items-center gap-3 pt-2 sm:col-span-2 lg:col-span-3">
          <button type="submit" className="h-10 rounded-lg bg-primary-orange px-5 text-sm font-semibold text-white shadow-sm hover:bg-orange-600">{t('comun.guardar')}</button>
          <button type="button" onClick={alCancelar} className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50">{t('comun.cancelar')}</button>
        </div>
      </form>
    </div>
  );
}
