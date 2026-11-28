import { useState, type FormEvent } from 'react';
import { recibirOrden, type ItemOrden, type LineaRecepcion, type OrdenCompra } from '@/api/compras';
import { textoError } from '@/api/client';
import type { MensajeAviso } from '@/components/Aviso';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { FilaRecepcion, type EntradaRecepcion } from './FilaRecepcion';

const VACIA: EntradaRecepcion = { numeroLote: '', fechaFabricacion: '', fechaVencimiento: '', cantidad: 0 };

const lineasQueLlegaron = (items: ItemOrden[], entradas: Record<number, EntradaRecepcion>): LineaRecepcion[] => {
  const lineas: LineaRecepcion[] = [];
  for (const i of items) {
    const e = entradas[i.id];
    if (e && e.cantidad > 0) {
      lineas.push({ detalleId: i.id, ...e });
    }
  }
  return lineas;
};

interface Props {
  orden: OrdenCompra;
  alTerminar: (mensaje: MensajeAviso) => void;
}

export function RecepcionOrden({ orden, alTerminar }: Props) {
  const { t } = useIdioma();
  const [entradas, setEntradas] = useState<Record<number, EntradaRecepcion>>({});
  const pendientes = orden.items.filter((i) => i.pendiente > 0);
  const cambiar = (id: number, c: Partial<EntradaRecepcion>) =>
    setEntradas((prev) => ({ ...prev, [id]: { ...VACIA, ...prev[id], ...c } }));

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const lineas = lineasQueLlegaron(orden.items, entradas);
    if (lineas.length === 0) return alTerminar({ tipo: 'error', texto: t('compras.recepcionVacia') });
    try {
      await recibirOrden(orden.id, lineas);
      alTerminar({ tipo: 'ok', texto: t('compras.recepcionOk') });
    } catch (err) {
      alTerminar({ tipo: 'error', texto: textoError(err) });
    }
  };

  return (
    <form noValidate onSubmit={(e) => void enviar(e)} aria-label={`${t('compras.recibir')} ${orden.numero}`} className="space-y-4 rounded-xl border border-border-clean bg-slate-50/50 p-4">
      <div className="flex items-center justify-between rounded-lg bg-emerald-50/80 border border-emerald-200 px-3.5 py-2">
        <p className="text-xs font-semibold text-emerald-800">{t('inventario.reglaSeisMeses')}</p>
        <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Protocolo AGEMED</span>
      </div>
      <div className="space-y-3">
        {pendientes.map((i) => (
          <FilaRecepcion key={i.id} item={i} entrada={entradas[i.id] ?? VACIA} alCambiar={(c) => cambiar(i.id, c)} />
        ))}
      </div>
      <div className="flex justify-end pt-2">
        <button type="submit" className="h-11 rounded-lg bg-primary-orange px-6 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-orange">
          {t('compras.recibir')}
        </button>
      </div>
    </form>
  );
}
