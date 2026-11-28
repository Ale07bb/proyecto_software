import type { Medicamento } from '@/api/inventario';
import { estiloCampo } from '@/components/Campo';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos } from '@/utils/formato';

export interface LineaCarrito {
  medicamento: Medicamento;
  cantidad: number;
  stockDisponible?: number;
}

/** Suma el producto al carrito: si ya estaba, aumenta su cantidad (escanear dos veces = dos unidades). */
export const agregarAlCarrito = (carrito: LineaCarrito[], medicamento: Medicamento, stockDisponible?: number): LineaCarrito[] =>
  carrito.some((l) => l.medicamento.id === medicamento.id)
    ? carrito.map((l) => (l.medicamento.id === medicamento.id ? { ...l, cantidad: l.cantidad + 1, ...(stockDisponible !== undefined && { stockDisponible }) } : l))
    : [...carrito, { medicamento, cantidad: 1, ...(stockDisponible !== undefined && { stockDisponible }) }];

export const totalCarrito = (carrito: readonly LineaCarrito[]): number =>
  Math.round(carrito.reduce((suma, l) => suma + Math.round(l.medicamento.precioVentaBase * 100) * l.cantidad, 0)) / 100;

interface FilaProps {
  linea: LineaCarrito;
  alCambiarCantidad: (medicamentoId: number, cantidad: number) => void;
  alQuitar: (medicamentoId: number) => void;
}

function FilaCarrito({ linea: l, alCambiarCantidad, alQuitar }: FilaProps) {
  const { t } = useIdioma();
  const maximo = l.stockDisponible !== undefined && l.stockDisponible > 0 ? l.stockDisponible : 10000;
  const excede = l.stockDisponible !== undefined && l.cantidad > l.stockDisponible;
  return (
    <tr key={l.medicamento.id} className="border-t border-slate-200">
      <td className="py-2 font-medium">
        {l.medicamento.nombreComercial}<br />
        <span className="text-xs font-normal text-slate-600">{l.medicamento.concentracion}</span>
      </td>
      <td className="text-right text-xs">
        {l.stockDisponible !== undefined ? (
          <span className={`font-semibold ${l.stockDisponible <= 5 ? 'text-amber-600' : 'text-slate-700'}`}>
            {l.stockDisponible} disp.
          </span>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </td>
      <td className="text-right">{bolivianos(l.medicamento.precioVentaBase)}</td>
      <td className="text-right">
        <input
          className={`${estiloCampo} w-20 text-right ${excede ? 'border-red-500 bg-red-50 font-bold text-red-700' : ''}`}
          type="number"
          min="1"
          max={maximo}
          aria-label={`${t('comun.cantidad')} ${l.medicamento.nombreComercial}`}
          value={l.cantidad}
          onChange={(e) => alCambiarCantidad(l.medicamento.id, Number(e.target.value))}
        />
      </td>
      <td className="text-right">{bolivianos(l.medicamento.precioVentaBase * l.cantidad)}</td>
      <td className="text-right">
        <button type="button" className="underline" aria-label={`${t('ventas.quitar')} ${l.medicamento.nombreComercial}`} onClick={() => alQuitar(l.medicamento.id)}>
          {t('ventas.quitar')}
        </button>
      </td>
    </tr>
  );
}

interface Props {
  carrito: LineaCarrito[];
  alCambiarCantidad: (medicamentoId: number, cantidad: number) => void;
  alQuitar: (medicamentoId: number) => void;
}

export function Carrito({ carrito, alCambiarCantidad, alQuitar }: Props) {
  const { t } = useIdioma();
  if (carrito.length === 0) return <p>{t('ventas.vacio')}</p>;
  return (
    <div className="overflow-x-auto rounded-lg bg-white p-4 shadow">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{t('ventas.carrito')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('comun.medicamento')}</th>
            <th scope="col" className="text-right">Stock</th>
            <th scope="col" className="text-right">{t('ventas.precio')}</th>
            <th scope="col" className="text-right">{t('comun.cantidad')}</th>
            <th scope="col" className="text-right">{t('ventas.subtotal')}</th>
            <th scope="col" />
          </tr>
        </thead>
        <tbody>
          {carrito.map((l) => (
            <FilaCarrito key={l.medicamento.id} linea={l} alCambiarCantidad={alCambiarCantidad} alQuitar={alQuitar} />
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-right text-xl font-bold">{t('ventas.total')}: {bolivianos(totalCarrito(carrito))}</p>
    </div>
  );
}
