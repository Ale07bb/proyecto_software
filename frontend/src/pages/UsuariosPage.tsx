import { useState, type FormEvent } from 'react';
import { actualizarUsuario, crearUsuario, listarRoles, listarUsuarios, restablecerClave } from '@/api/administracion';
import type { Usuario } from '@/api/auth';
import { listarSucursales } from '@/api/sistema';
import { ApiError, textoError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Aviso, type MensajeAviso } from '@/components/Aviso';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { FormularioUsuario, formularioVacio, type DatosFormulario } from './usuarios/FormularioUsuario';
import { TablaUsuarios } from './usuarios/TablaUsuarios';

/** Si el servidor detalla que campo fallo (por ejemplo la politica de contrasena), se agrega al mensaje. */
const mensajeConDetalle = (err: unknown): string => {
  const detalle = err instanceof ApiError && err.detalle ? JSON.stringify((err.detalle as { fieldErrors?: unknown }).fieldErrors ?? '') : '';
  return `${(err as Error).message} ${detalle === '""' ? '' : detalle}`.trim();
};

const desdeUsuario = (u: Usuario): DatosFormulario => ({
  id: u.id, nombre: u.nombre, email: u.email, password: '', rolId: u.rolId, sucursalId: u.sucursalId, estado: u.estado === 'ACTIVO' ? 'ACTIVO' : 'INACTIVO',
});

/** Administracion de usuarios (RF-18, W04 4: usuarios y permisos por rol). */
export function UsuariosPage() {
  const { t } = useIdioma();
  const { usuario: yo } = useAuth();
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  const [form, setForm] = useState<DatosFormulario | null>(null);
  const [mensaje, setMensaje] = useState<MensajeAviso | null>(null);
  const lista = useDatos(() => listarUsuarios(buscado || undefined), [buscado]);
  const roles = useDatos(() => listarRoles(), []);
  const sucursales = useDatos(() => listarSucursales(), []);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setMensaje(null);
    try {
      if (form.id === null) await crearUsuario({ nombre: form.nombre, email: form.email, password: form.password, rolId: form.rolId, sucursalId: form.sucursalId });
      else await actualizarUsuario(form.id, { nombre: form.nombre, rolId: form.rolId, sucursalId: form.sucursalId, estado: form.estado });
      setForm(null);
      lista.recargar();
    } catch (err) {
      setMensaje({ tipo: 'error', texto: mensajeConDetalle(err) });
    }
  };

  const nuevaClave = async (u: Usuario) => {
    const password = window.prompt(`${t('usuarios.nuevaClave')} — ${u.email}\n${t('usuarios.claveAyuda')}`);
    if (!password) return;
    try {
      await restablecerClave(u.id, password);
      setMensaje({ tipo: 'ok', texto: t('usuarios.claveRestablecida') });
    } catch (err) {
      setMensaje({ tipo: 'error', texto: textoError(err) });
    }
  };

  const errorDeCarga = lista.error ?? roles.error ?? sucursales.error;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold">{t('usuarios.titulo')}</h1>
        <button type="button" className="rounded bg-cobalt px-4 py-2 font-semibold text-white" onClick={() => setForm(formularioVacio(roles.datos?.[0]?.id, sucursales.datos?.[0]?.id))}>{t('usuarios.nuevo')}</button>
      </div>
      <form role="search" onSubmit={(e) => { e.preventDefault(); setBuscado(texto.trim()); }} className="flex gap-2">
        <label htmlFor="buscar" className="sr-only">{t('usuarios.buscar')}</label>
        <input id="buscar" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={t('usuarios.buscar')} className="w-full rounded border border-slate-400 px-3 py-2" />
      </form>
      <Aviso mensaje={mensaje ?? (errorDeCarga ? { tipo: 'error', texto: errorDeCarga } : null)} />
      {form && <FormularioUsuario form={form} roles={roles.datos ?? []} sucursales={sucursales.datos ?? []} alCambiar={(c) => setForm({ ...form, ...c })} alGuardar={(e) => void guardar(e)} alCancelar={() => setForm(null)} />}
      <TablaUsuarios lista={lista.datos ?? []} idPropio={yo?.id} alEditar={(u) => setForm(desdeUsuario(u))} alRestablecerClave={(u) => void nuevaClave(u)} />
    </div>
  );
}
