import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { listarTransferencias, type Transferencia } from '@/api/inventario';
import { useAuth } from '@/auth/AuthProvider';

function avisarSalidas(datos: Transferencia[], sucId: number, firmaRef: { current: string }, nav: (r: string) => void) {
  const porDespachar = datos.filter(
    (tr) => tr.origenId === sucId && (tr.estado === 'SOLICITADA' || tr.estado === 'APROBADA'),
  );
  if (porDespachar.length === 0) return;
  const firma = `${sucId}:${porDespachar.map((p) => p.id).sort().join(',')}`;
  if (firmaRef.current === firma) return;
  firmaRef.current = firma;
  const pl = porDespachar.length > 1;
  toast.info(`Tienes ${porDespachar.length} solicitud${pl ? 'es' : ''} de transferencia por despachar.`, {
    id: `transf-salidas-global-${sucId}`,
    duration: 8000,
    action: { label: 'Revisar', onClick: () => nav('/transferencias?tab=salidas') },
  });
}

function avisarTransito(datos: Transferencia[], sucId: number, firmaRef: { current: string }, nav: (r: string) => void) {
  const porRecibir = datos.filter((tr) => tr.destinoId === sucId && tr.estado === 'DESPACHADA');
  if (porRecibir.length === 0) return;
  const firma = `${sucId}:${porRecibir.map((p) => p.id).sort().join(',')}`;
  if (firmaRef.current === firma) return;
  firmaRef.current = firma;
  const pl = porRecibir.length > 1;
  toast.info(`Tienes ${porRecibir.length} transferencia${pl ? 's' : ''} en tránsito hacia tu sucursal. Revisa y confirma recepción.`, {
    id: `transf-transito-global-${sucId}`,
    duration: 8000,
    action: { label: 'Ver / Recibir', onClick: () => nav('/transferencias?tab=transito') },
  });
}

export function useAvisoTransferenciasGlobal() {
  const { usuario, tiene } = useAuth();
  const navigate = useNavigate();
  const firmaSalidasRef = useRef('');
  const firmaTransitoRef = useRef('');

  useEffect(() => {
    if (!usuario?.sucursalId || !tiene('transferencias:ver')) return;
    let cancelado = false;
    listarTransferencias()
      .then((datos) => {
        if (cancelado || !datos) return;
        const sucId = usuario.sucursalId!;
        if (tiene('transferencias:despachar') || tiene('transferencias:aprobar')) {
          avisarSalidas(datos, sucId, firmaSalidasRef, navigate);
        }
        if (tiene('transferencias:recibir')) {
          avisarTransito(datos, sucId, firmaTransitoRef, navigate);
        }
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [usuario?.sucursalId, tiene, navigate]);
}
