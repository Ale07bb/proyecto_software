import type { ItemOrden } from '@/api/compras';
import { useIdioma } from '@/i18n/IdiomaProvider';

export interface EntradaRecepcion {
  numeroLote: string;
  fechaFabricacion: string;
  fechaVencimiento: string;
  cantidad: number;
}

export const fechaMinima6Meses = (): string => {
  const d = new Date();
  d.setDate(d.getDate() + 180);
  return d.toISOString().slice(0, 10);
};

interface FilaProps {
  item: ItemOrden;
  entrada: EntradaRecepcion;
  alCambiar: (cambios: Partial<EntradaRecepcion>) => void;
}

function InfoProducto({ nombre, pendiente, tFaltan }: { nombre: string; pendiente: number; tFaltan: string }) {
  return (
    <div>
      <p className="font-semibold text-slate-900">{nombre}</p>
      <p className="text-xs text-slate-500">
        {tFaltan}: <span className="font-semibold text-amber-700 tabular-nums">{pendiente}</span>
      </p>
    </div>
  );
}

export function FilaRecepcion({ item, entrada, alCambiar }: FilaProps) {
  const { t } = useIdioma();
  const etiqueta = (clave: 'inventario.lote' | 'inventario.fabricacion' | 'inventario.vencimiento' | 'compras.cantidadRecibir') =>
    `${t(clave)} — ${item.medicamentoNombre}`;
  const llega = entrada.cantidad > 0;

  return (
    <div className="grid items-end gap-3 rounded-lg border border-border-clean bg-surface p-3.5 sm:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
      <InfoProducto nombre={item.medicamentoNombre} pendiente={item.pendiente} tFaltan={t('compras.faltan')} />
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">{t('compras.cantidadRecibir')}</label>
        <input
          aria-label={etiqueta('compras.cantidadRecibir')}
          className="h-11 w-full rounded-lg border border-border-clean bg-white px-3 text-sm tabular-nums focus:border-cobalt focus:outline-none"
          type="number"
          min="0"
          max={Math.max(1, item.pendiente)}
          value={entrada.cantidad}
          onChange={(e) => alCambiar({ cantidad: Number(e.target.value) })}
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">{t('inventario.lote')}</label>
        <input
          aria-label={etiqueta('inventario.lote')}
          className="h-11 w-full rounded-lg border border-border-clean bg-white px-3 text-sm focus:border-cobalt focus:outline-none"
          maxLength={40}
          required={llega}
          value={entrada.numeroLote}
          onChange={(e) => alCambiar({ numeroLote: e.target.value })}
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">{t('inventario.fabricacion')}</label>
        <input
          aria-label={etiqueta('inventario.fabricacion')}
          className="h-11 w-full rounded-lg border border-border-clean bg-white px-3 text-sm focus:border-cobalt focus:outline-none"
          type="date"
          required={llega}
          value={entrada.fechaFabricacion}
          onChange={(e) => alCambiar({ fechaFabricacion: e.target.value })}
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">{t('inventario.vencimiento')}</label>
        <input
          aria-label={etiqueta('inventario.vencimiento')}
          className="h-11 w-full rounded-lg border border-border-clean bg-white px-3 text-sm focus:border-cobalt focus:outline-none"
          type="date"
          required={llega}
          min={fechaMinima6Meses()}
          value={entrada.fechaVencimiento}
          onChange={(e) => alCambiar({ fechaVencimiento: e.target.value })}
        />
      </div>
    </div>
  );
}
