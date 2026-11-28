import { useState } from 'react';
import { actualizarProveedor, crearProveedor, listarProveedores, type DatosProveedor, type Proveedor } from '@/api/compras';
import { textoError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Aviso, avisoOError, type MensajeAviso } from '@/components/Aviso';
import { PageHeader } from '@/components/ui/PageHeader';
import { SearchToolbar } from '@/components/ui/SearchToolbar';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { FormularioProveedor } from './proveedores/FormularioProveedor';
import { ProveedoresKpiGrid } from './proveedores/ProveedoresKpiGrid';
import { ProveedoresTable } from './proveedores/ProveedoresTable';

export function ProveedoresPage() {
  const { t } = useIdioma();
  const { tiene } = useAuth();
  const puedeGestionar = tiene('compras:gestionar');
  const [texto, setTexto] = useState('');
  const [edicion, setEdicion] = useState<{ proveedor: Proveedor | null } | null>(null);
  const [aviso, setAviso] = useState<MensajeAviso | null>(null);
  const lista = useDatos(() => listarProveedores(texto || undefined), [texto]);

  const guardar = async (datos: DatosProveedor) => {
    try {
      const actual = edicion?.proveedor;
      if (actual) {
        const { nit: _fijo, ...cambios } = datos;
        await actualizarProveedor(actual.id, cambios);
      } else {
        await crearProveedor(datos);
      }
      setEdicion(null);
      setAviso({ tipo: 'ok', texto: t('proveedores.guardado') });
      lista.recargar();
    } catch (e) {
      setAviso({ tipo: 'error', texto: textoError(e) });
    }
  };

  const cambiarEstado = async (p: Proveedor) => {
    if (p.estado === 'ACTIVO' && !window.confirm(`${t('proveedores.confirmaBaja')} ${p.razonSocial}?`)) return;
    try {
      await actualizarProveedor(p.id, { estado: p.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO' });
      setAviso(null);
      lista.recargar();
    } catch (e) {
      setAviso({ tipo: 'error', texto: textoError(e) });
    }
  };

  const btn = puedeGestionar ? (
    <button
      type="button"
      className="inline-flex h-11 items-center justify-center rounded-lg bg-primary-orange px-5 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-orange"
      onClick={() => setEdicion({ proveedor: null })}
    >
      {t('proveedores.nuevo')}
    </button>
  ) : undefined;

  return (
    <div className="space-y-4">
      <PageHeader titulo={t('proveedores.titulo')} subtitulo="Directorio de laboratorios y distribuidores" accion={btn} />
      <ProveedoresKpiGrid lista={lista.datos ?? []} />
      <SearchToolbar valor={texto} alCambiar={setTexto} placeholder={t('proveedores.buscar')} />
      <Aviso mensaje={avisoOError(aviso, lista.error)} />
      {edicion && <FormularioProveedor inicial={edicion.proveedor} alGuardar={guardar} alCancelar={() => setEdicion(null)} />}
      {lista.cargando ? <p>{t('inicio.cargando')}</p> : <ProveedoresTable lista={lista.datos ?? []} puedeGestionar={puedeGestionar} alEditar={(p) => setEdicion({ proveedor: p })} alCambiarEstado={(p) => void cambiarEstado(p)} />}
    </div>
  );
}
