import { useState, type FormEvent } from 'react';
import type { DatosProveedor, Proveedor } from '@/api/compras';
import { Campo } from '@/components/Campo';
import { useIdioma } from '@/i18n/IdiomaProvider';

const VACIO: DatosProveedor = { nit: '', razonSocial: '', contactoNombre: '', telefono: '', email: '' };

interface Props {
  inicial: Proveedor | null;
  alGuardar: (datos: DatosProveedor) => Promise<void>;
  alCancelar: () => void;
}

export function FormularioProveedor({ inicial, alGuardar, alCancelar }: Props) {
  const { t } = useIdioma();
  const [d, setD] = useState<DatosProveedor>(inicial ?? VACIO);
  const texto = (campo: keyof DatosProveedor) => (e: { target: { value: string } }) => setD({ ...d, [campo]: e.target.value });
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    void alGuardar(d);
  };

  return (
    <form onSubmit={enviar} aria-label={inicial ? t('proveedores.editar') : t('proveedores.nuevo')} className="grid gap-4 rounded-xl border border-border-clean bg-surface p-6 shadow-sm sm:grid-cols-2">
      <Campo id="pv-nit" etiqueta={t('proveedores.nit')} ayuda={t('proveedores.nitAyuda')}>
        {(p) => <input {...p} required pattern="[0-9]{7,13}" inputMode="numeric" disabled={inicial !== null} value={d.nit} onChange={texto('nit')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
      </Campo>
      <Campo id="pv-razon" etiqueta={t('proveedores.razon')}>
        {(p) => <input {...p} required maxLength={150} value={d.razonSocial} onChange={texto('razonSocial')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
      </Campo>
      <Campo id="pv-contacto" etiqueta={t('proveedores.contacto')}>
        {(p) => <input {...p} required maxLength={120} value={d.contactoNombre} onChange={texto('contactoNombre')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
      </Campo>
      <Campo id="pv-tel" etiqueta={t('proveedores.telefono')}>
        {(p) => <input {...p} required type="tel" maxLength={20} value={d.telefono} onChange={texto('telefono')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
      </Campo>
      <Campo id="pv-email" etiqueta={t('proveedores.email')}>
        {(p) => <input {...p} required type="email" maxLength={120} value={d.email} onChange={texto('email')} className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none" />}
      </Campo>
      <div className="flex items-end justify-end gap-3 sm:col-span-2">
        <button type="button" onClick={alCancelar} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">{t('comun.cancelar')}</button>
        <button type="submit" className="h-10 rounded-lg bg-primary-orange px-5 text-sm font-semibold text-white shadow-sm hover:bg-orange-600">{t('comun.guardar')}</button>
      </div>
    </form>
  );
}
