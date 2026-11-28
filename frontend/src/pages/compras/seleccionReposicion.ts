import { useState } from 'react';
import type { Sugerencia } from '@/api/compras';
import { cantidadDe, costoDe, type Ajuste } from './TablaSugerencias';

/** El proveedor al que mas veces se le compro lo que esta en la lista (si hay empate, el primero). */
export const proveedorMasFrecuente = (sugerencias: Sugerencia[]): number => {
  const cuenta = new Map<number, number>();
  for (const s of sugerencias) if (s.proveedorSugeridoId) cuenta.set(s.proveedorSugeridoId, (cuenta.get(s.proveedorSugeridoId) ?? 0) + 1);
  return [...cuenta].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
};

export type ResultadoOrden = { items: { medicamentoId: number; cantidad: number; costoUnitario: number }[] } | { error: 'reposicion.sinSeleccion' | 'reposicion.costoFalta' };

/** Convierte lo seleccionado en los renglones de la orden, o dice por que todavia no se puede generar. */
export const armarItems = (lista: Sugerencia[], excluidos: ReadonlySet<number>, ajustes: Readonly<Record<number, Ajuste>>): ResultadoOrden => {
  const items = lista
    .filter((s) => !excluidos.has(s.medicamentoId))
    .map((s) => ({ medicamentoId: s.medicamentoId, cantidad: cantidadDe(s, ajustes[s.medicamentoId]), costoUnitario: costoDe(s, ajustes[s.medicamentoId]) }));
  if (items.length === 0) return { error: 'reposicion.sinSeleccion' };
  return items.some((i) => i.costoUnitario <= 0) ? { error: 'reposicion.costoFalta' } : { items };
};

/** Que renglones se incluyen y que cantidad o costo se ajusto a mano; lo demas usa lo sugerido. */
export function useSeleccion() {
  const [excluidos, setExcluidos] = useState<ReadonlySet<number>>(new Set());
  const [ajustes, setAjustes] = useState<Record<number, Ajuste>>({});
  const incluir = (id: number, si: boolean) => {
    const nuevo = new Set(excluidos);
    if (si) nuevo.delete(id);
    else nuevo.add(id);
    setExcluidos(nuevo);
  };
  const ajustar = (id: number, cambios: Ajuste) => setAjustes({ ...ajustes, [id]: { ...ajustes[id], ...cambios } });
  return { excluidos, ajustes, incluir, ajustar };
}
