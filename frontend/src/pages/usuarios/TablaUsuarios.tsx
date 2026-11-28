import type { Usuario } from '@/api/auth';
import { useIdioma } from '@/i18n/IdiomaProvider';

const COLUMNAS = ['usuarios.nombre', 'usuarios.correo', 'usuarios.rol', 'usuarios.sucursal', 'usuarios.estado', 'usuarios.doble'] as const;

interface Props {
  lista: Usuario[];
  idPropio: number | undefined;
  alEditar: (u: Usuario) => void;
  alRestablecerClave: (u: Usuario) => void;
}

export function TablaUsuarios({ lista, idPropio, alEditar, alRestablecerClave }: Props) {
  const { t } = useIdioma();
  return (
    <div className="overflow-x-auto rounded-lg bg-white shadow">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{t('usuarios.titulo')}</caption>
        <thead className="bg-slate-100">
          <tr>
            {COLUMNAS.map((k) => <th key={k} scope="col" className="px-3 py-2">{t(k)}</th>)}
            <th scope="col" className="px-3 py-2"><span className="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody>
          {lista.length === 0 && <tr><td colSpan={7} className="px-3 py-4 text-slate-600">{t('usuarios.vacio')}</td></tr>}
          {lista.map((u) => (
            <tr key={u.id} className="border-t">
              <td className="px-3 py-2">{u.nombre}{u.id === idPropio && ' *'}</td>
              <td className="px-3 py-2">{u.email}</td>
              <td className="px-3 py-2">{u.rol}</td>
              <td className="px-3 py-2">{u.sucursalNombre}</td>
              <td className="px-3 py-2">{u.estado === 'ACTIVO' ? t('usuarios.activo') : t('usuarios.inactivo')}</td>
              <td className="px-3 py-2">{u.totpActivo ? '✔' : '—'}</td>
              <td className="space-x-3 px-3 py-2">
                <button type="button" className="text-cobalt underline" onClick={() => alEditar(u)}>{t('usuarios.editar')}</button>
                <button type="button" className="text-cobalt underline" onClick={() => alRestablecerClave(u)}>{t('usuarios.nuevaClave')}</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
