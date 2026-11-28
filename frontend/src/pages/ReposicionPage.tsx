import { useState } from 'react';
import { crearOrden } from '@/api/compras';
import { textoError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { esRolLocal } from '@/auth/alcance';
import { Aviso, avisoOError, type MensajeAviso } from '@/components/Aviso';
import { PageHeader } from '@/components/ui/PageHeader';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { CuerpoReposicion } from './compras/CuerpoReposicion';
import { FiltrosReposicion } from './compras/FiltrosReposicion';
import { armarItems, proveedorMasFrecuente, useSeleccion } from './compras/seleccionReposicion';
import { useReposicion } from './compras/useReposicion';

export function ReposicionPage() {
  const { t } = useIdioma();
  const { usuario, tiene } = useAuth();
  const puedeGestionar = tiene('compras:gestionar');
  const [sucursalId, setSucursalId] = useState(usuario?.sucursalId ?? 0);
  const [proveedorId, setProveedorId] = useState(0);
  const [aviso, setAviso] = useState<MensajeAviso | null>(null);
  const seleccion = useSeleccion();
  const { sugerencias, lista, activos, sucursales } = useReposicion(sucursalId);
  const elegido = proveedorId || proveedorMasFrecuente(lista) || (activos[0]?.id ?? 0);

  const generar = async () => {
    const orden = armarItems(lista, seleccion.excluidos, seleccion.ajustes);
    if ('error' in orden) {
      setAviso({ tipo: 'error', texto: t(orden.error) });
      return;
    }
    try {
      await crearOrden({ proveedorId: elegido, sucursalId, items: orden.items });
      setAviso({ tipo: 'ok', texto: t('reposicion.generada') });
      sugerencias.recargar();
    } catch (e) {
      setAviso({ tipo: 'error', texto: textoError(e) });
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader titulo={t('reposicion.titulo')} subtitulo={t('reposicion.intro')} />
      <FiltrosReposicion
        sucursales={sucursales}
        sucursalId={sucursalId}
        elegirSucursal={!esRolLocal(usuario?.rol)}
        alCambiarSucursal={setSucursalId}
        proveedores={activos}
        proveedorId={elegido}
        elegirProveedor={puedeGestionar}
        alCambiarProveedor={setProveedorId}
      />
      <Aviso mensaje={avisoOError(aviso, sugerencias.error)} />
      <CuerpoReposicion
        lista={lista}
        cargando={sugerencias.cargando}
        excluidos={seleccion.excluidos}
        ajustes={seleccion.ajustes}
        puedeGestionar={puedeGestionar}
        alIncluir={seleccion.incluir}
        alAjustar={seleccion.ajustar}
        alGenerar={() => void generar()}
      />
    </div>
  );
}
