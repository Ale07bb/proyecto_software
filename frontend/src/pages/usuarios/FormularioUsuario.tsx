import type { FormEvent } from 'react';
import type { Rol } from '@/api/administracion';
import type { Sucursal } from '@/api/sistema';
import { Campo } from '@/components/Campo';
import { useIdioma } from '@/i18n/IdiomaProvider';

export interface DatosFormulario {
  id: number | null;
  nombre: string;
  email: string;
  password: string;
  rolId: number;
  sucursalId: number;
  estado: 'ACTIVO' | 'INACTIVO';
}

export const formularioVacio = (rolId = 0, sucursalId = 0): DatosFormulario => ({ id: null, nombre: '', email: '', password: '', rolId, sucursalId, estado: 'ACTIVO' });

interface Props {
  form: DatosFormulario;
  roles: Rol[];
  sucursales: Sucursal[];
  alCambiar: (cambios: Partial<DatosFormulario>) => void;
  alGuardar: (e: FormEvent) => void;
  alCancelar: () => void;
}

/** Contrasena inicial (solo al crear) o estado (solo al editar). */
function CampoClaveOEstado({ form, alCambiar }: Pick<Props, 'form' | 'alCambiar'>) {
  const { t } = useIdioma();
  if (form.id === null) {
    return (
      <div className="sm:col-span-2">
        <Campo id="u-clave" etiqueta={t('usuarios.clave')} ayuda={t('usuarios.claveAyuda')}>
          {(p) => <input {...p} type="password" autoComplete="new-password" required minLength={10} value={form.password} onChange={(e) => alCambiar({ password: e.target.value })} />}
        </Campo>
      </div>
    );
  }
  return (
    <Campo id="u-estado" etiqueta={t('usuarios.estado')}>
      {(p) => (
        <select {...p} value={form.estado} onChange={(e) => alCambiar({ estado: e.target.value as 'ACTIVO' | 'INACTIVO' })}>
          <option value="ACTIVO">{t('usuarios.activo')}</option>
          <option value="INACTIVO">{t('usuarios.inactivo')}</option>
        </select>
      )}
    </Campo>
  );
}

export function FormularioUsuario({ form, roles, sucursales, alCambiar, alGuardar, alCancelar }: Props) {
  const { t } = useIdioma();
  return (
    <form onSubmit={alGuardar} className="grid gap-3 rounded-lg bg-white p-4 shadow sm:grid-cols-2" aria-label={form.id === null ? t('usuarios.nuevo') : t('usuarios.editar')}>
      <Campo id="u-nombre" etiqueta={t('usuarios.nombre')}>
        {(p) => <input {...p} required minLength={3} value={form.nombre} onChange={(e) => alCambiar({ nombre: e.target.value })} />}
      </Campo>
      <Campo id="u-email" etiqueta={t('usuarios.correo')}>
        {(p) => <input {...p} type="email" required disabled={form.id !== null} value={form.email} onChange={(e) => alCambiar({ email: e.target.value })} />}
      </Campo>
      <Campo id="u-rol" etiqueta={t('usuarios.rol')}>
        {(p) => <select {...p} value={form.rolId} onChange={(e) => alCambiar({ rolId: Number(e.target.value) })}>{roles.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select>}
      </Campo>
      <Campo id="u-suc" etiqueta={t('usuarios.sucursal')}>
        {(p) => <select {...p} value={form.sucursalId} onChange={(e) => alCambiar({ sucursalId: Number(e.target.value) })}>{sucursales.map((s) => <option key={s.id} value={s.id}>{s.nombre} — {s.ciudad}</option>)}</select>}
      </Campo>
      <CampoClaveOEstado form={form} alCambiar={alCambiar} />
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" className="rounded bg-emerald px-4 py-2 font-semibold text-white">{form.id === null ? t('usuarios.crear') : t('usuarios.guardar')}</button>
        <button type="button" className="rounded border border-slate-400 px-4 py-2" onClick={alCancelar}>{t('usuarios.cancelar')}</button>
      </div>
    </form>
  );
}
