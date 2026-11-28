import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { avanzarTransferencia, listarTransferencias, obtenerGuia, type GuiaRemision, type Transferencia } from '@/api/inventario';
import { textoError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Aviso, avisoOError, type MensajeAviso } from '@/components/Aviso';
import { PageHeader } from '@/components/ui/PageHeader';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { SolicitudForm } from './transferencias/SolicitudForm';
import { TransferenciasGuiaModal } from './transferencias/TransferenciasGuiaModal';
import { TransferenciasTable } from './transferencias/TransferenciasTable';
import { TransferenciasTabs } from './transferencias/TransferenciasTabs';
import type { Paso } from './transferencias/FilaTransferencia';

const notificarAvanzar = (tr: Transferencia, paso: Paso, numGuia?: string | null) => {
  if (paso === 'despachar') {
    const guia = numGuia || `GR-${tr.id}`;
    toast.success(`Transferencia #${tr.id} despachada con éxito. Guía de Remisión ${guia} emitida con asignación FEFO automática.`);
  } else if (paso === 'recibir') {
    toast.success(`Transferencia #${tr.id} recibida con éxito. Stock ingresado al inventario local.`);
  } else {
    toast.success(`Transferencia #${tr.id} aprobada para despacho.`);
  }
};

const filtrarTransferencias = (items: Transferencia[], tab: string, esAdm: boolean, sucId?: number) => {
  if (tab === 'SALIDAS') {
    return items.filter((tr) => (esAdm || tr.origenId === sucId) && (tr.estado === 'SOLICITADA' || tr.estado === 'APROBADA' || tr.estado === 'DESPACHADA'));
  }
  if (tab === 'TRANSITO') {
    return items.filter((tr) => (esAdm || tr.destinoId === sucId) && (tr.estado === 'DESPACHADA' || tr.estado === 'RECEPCIONADA'));
  }
  return items;
};

function BotonSolicitar({ tiene, alAbrir }: { tiene: (p: string) => boolean; alAbrir: () => void }) {
  const { t } = useIdioma();
  if (!tiene('transferencias:solicitar')) return null;
  return (
    <button
      type="button"
      className="inline-flex h-11 items-center justify-center rounded-lg bg-primary-orange px-5 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-orange"
      onClick={alAbrir}
    >
      {t('transf.solicitar')}
    </button>
  );
}

export function TransferenciasPage() {
  const { t } = useIdioma();
  const { tiene, usuario } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const lista = useDatos(() => listarTransferencias(), []);
  const [solicitando, setSolicitando] = useState(false);
  const [guia, setGuia] = useState<GuiaRemision | null>(null);
  const [aviso, setAviso] = useState<MensajeAviso | null>(null);

  const tabParam = searchParams.get('tab')?.toUpperCase();
  const pestaña = tabParam === 'SALIDAS' || tabParam === 'TRANSITO' ? tabParam : 'TODAS';

  const avanzar = async (tr: Transferencia, paso: Paso) => {
    try {
      const res = await avanzarTransferencia(tr.id, paso);
      setAviso(null);
      notificarAvanzar(tr, paso, res.guiaRemision);
      lista.recargar();
    } catch (e) {
      setAviso({ tipo: 'error', texto: textoError(e) });
    }
  };

  const verGuia = (tr: Transferencia) =>
    obtenerGuia(tr.id).then(setGuia).catch((e: unknown) => setAviso({ tipo: 'error', texto: textoError(e) }));

  const alTerminar = (m: MensajeAviso) => {
    setAviso(m);
    if (m.tipo === 'ok') {
      setSolicitando(false);
      toast.success('Transferencia solicitada con éxito.');
      lista.recargar();
    }
  };

  const datos = lista.datos ?? [];
  const esAdmin = usuario?.rol === 'ADMINISTRADOR';
  const salidas = datos.filter((tr) => (esAdmin || tr.origenId === usuario?.sucursalId) && (tr.estado === 'SOLICITADA' || tr.estado === 'APROBADA')).length;
  const transito = datos.filter((tr) => (esAdmin || tr.destinoId === usuario?.sucursalId) && tr.estado === 'DESPACHADA').length;
  const filtradas = filtrarTransferencias(datos, pestaña, esAdmin, usuario?.sucursalId);

  return (
    <div className="space-y-4">
      <PageHeader
        titulo={t('transf.titulo')}
        subtitulo="Control logístico y Guías de Remisión"
        accion={<BotonSolicitar tiene={tiene} alAbrir={() => setSolicitando(true)} />}
      />
      <Aviso mensaje={avisoOError(aviso, lista.error)} />
      {solicitando && <SolicitudForm alCancelar={() => setSolicitando(false)} alTerminar={alTerminar} />}
      {guia && <TransferenciasGuiaModal guia={guia} alCerrar={() => setGuia(null)} />}
      <TransferenciasTabs pestaña={pestaña} alCambiar={(p) => setSearchParams({ tab: p.toLowerCase() })} salidas={salidas} transito={transito} total={datos.length} />
      <TransferenciasTable datos={filtradas} puede={tiene} alAvanzar={(x, p) => void avanzar(x, p)} alVerGuia={verGuia} />
    </div>
  );
}
