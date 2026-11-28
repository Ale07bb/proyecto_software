import { useState } from 'react';
import { consultarInventario, type ItemInventario } from '@/api/inventario';
import { listarSucursales } from '@/api/sistema';
import { useAuth } from '@/auth/AuthProvider';
import { esRolLocal } from '@/auth/alcance';
import { Aviso, avisoOError, type MensajeAviso } from '@/components/Aviso';
import { PageHeader } from '@/components/ui/PageHeader';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { InventarioKpiGrid } from './inventario/InventarioKpiGrid';
import { InventarioTable } from './inventario/InventarioTable';
import { BotonRecibir, InventarioToolbar } from './inventario/InventarioToolbar';
import { RecepcionForm } from './inventario/RecepcionForm';

function ContenidoInventario({ cargando, datos, cargandoTexto }: { cargando: boolean; datos?: ItemInventario[] | null; cargandoTexto: string }) {
  if (cargando) return <p>{cargandoTexto}</p>;
  return <InventarioTable items={datos ?? []} />;
}

function ModalRecepcion({ abierto, sucursalId, alCancelar, alTerminar }: { abierto: boolean; sucursalId: number; alCancelar: () => void; alTerminar: (m: MensajeAviso) => void }) {
  if (!abierto) return null;
  return <RecepcionForm sucursalId={sucursalId} alCancelar={alCancelar} alTerminar={alTerminar} />;
}

/** Existencias por sucursal con semáforo FEFO, lotes y kárdex (RF-04 a RF-06). */
export function InventarioPage() {
  const { t } = useIdioma();
  const { usuario, tiene } = useAuth();
  const propia = usuario?.sucursalId ?? 0;
  const [sucursalId, setSucursalId] = useState<number>(propia);
  const [texto, setTexto] = useState('');
  const [recibiendo, setRecibiendo] = useState(false);
  const [aviso, setAviso] = useState<MensajeAviso | null>(null);
  const sucursales = useDatos(() => listarSucursales(), []);
  const inventario = useDatos(
    () => consultarInventario(sucursalId || undefined, texto || undefined),
    [sucursalId, texto]
  );

  const terminar = (m: MensajeAviso) => {
    setAviso(m);
    if (m.tipo === 'ok') {
      setRecibiendo(false);
      inventario.recargar();
    }
  };

  const btn = tiene('inventario:registrar') ? <BotonRecibir alRecibir={() => setRecibiendo(true)} /> : undefined;

  return (
    <div className="space-y-4">
      <PageHeader titulo={t('inventario.titulo')} subtitulo="Existencias y semáforo FEFO" accion={btn} />
      <InventarioKpiGrid items={inventario.datos ?? []} />
      <InventarioToolbar
        sucursales={sucursales.datos ?? []}
        sucursalId={sucursalId}
        texto={texto}
        elegirSucursal={!esRolLocal(usuario?.rol)}
        alCambiarSucursal={setSucursalId}
        alCambiarTexto={setTexto}
      />
      <Aviso mensaje={avisoOError(aviso, inventario.error)} />
      <ModalRecepcion abierto={recibiendo} sucursalId={sucursalId || propia} alCancelar={() => setRecibiendo(false)} alTerminar={terminar} />
      <ContenidoInventario cargando={inventario.cargando} datos={inventario.datos} cargandoTexto={t('inicio.cargando')} />
    </div>
  );
}
