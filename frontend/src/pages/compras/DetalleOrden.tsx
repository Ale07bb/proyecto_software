import { cancelarOrden, type OrdenCompra } from '@/api/compras';
import { textoError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import type { MensajeAviso } from '@/components/Aviso';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos, porcentaje } from '@/utils/formato';
import { RecepcionOrden } from './RecepcionOrden';

interface Props {
  orden: OrdenCompra;
  alCambiar: (mensaje: MensajeAviso) => void;
}

function TablaItems({ orden }: { orden: OrdenCompra }) {
  const { t } = useIdioma();
  return (
    <table className="w-full text-left text-sm">
      <caption className="sr-only">{orden.numero}</caption>
      <thead>
        <tr className="border-b border-border-clean text-xs font-semibold text-slate-500 uppercase">
          <th scope="col" className="pb-2">{t('comun.medicamento')}</th>
          <th scope="col" className="pb-2 text-right">{t('compras.pedido')}</th>
          <th scope="col" className="pb-2 text-right">{t('compras.recibido')}</th>
          <th scope="col" className="pb-2 text-right">{t('compras.faltan')}</th>
          <th scope="col" className="pb-2 text-right">{t('compras.costo')}</th>
          <th scope="col" className="pb-2 text-right">{t('compras.margen')}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border-clean">
        {orden.items.map((i) => (
          <tr key={i.id} className="tabular-nums">
            <td className="py-2 font-medium text-slate-800">{i.medicamentoNombre}</td>
            <td className="py-2 text-right">{i.cantidadPedida}</td>
            <td className="py-2 text-right">{i.cantidadRecibida}</td>
            <td className="py-2 text-right font-semibold text-amber-700">{i.pendiente}</td>
            <td className="py-2 text-right">{bolivianos(i.costoUnitario)}</td>
            <td className="py-2 text-right font-medium text-slate-900">{porcentaje(i.margen)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function DetalleOrden({ orden, alCambiar }: Props) {
  const { t } = useIdioma();
  const { tiene } = useAuth();
  const abierta = orden.estado === 'PENDIENTE' || orden.estado === 'PARCIAL';

  const cancelar = async () => {
    if (!window.confirm(`${t('compras.confirmaCancelar')} ${orden.numero}?`)) return;
    try {
      await cancelarOrden(orden.id);
      alCambiar({ tipo: 'ok', texto: t('compras.cancelada') });
    } catch (e) {
      alCambiar({ tipo: 'error', texto: textoError(e) });
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-border-clean bg-surface p-4 shadow-xs">
      <TablaItems orden={orden} />
      {abierta && tiene('compras:recibir') && <RecepcionOrden orden={orden} alTerminar={alCambiar} />}
      {abierta && tiene('compras:gestionar') && (
        <button type="button" className="text-sm font-semibold text-rose-600 underline hover:text-rose-700" onClick={() => void cancelar()}>
          {t('compras.cancelar')}
        </button>
      )}
    </div>
  );
}
