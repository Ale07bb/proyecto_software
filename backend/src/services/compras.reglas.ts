/**
 * Reglas puras de compras y reposicion (sin base de datos ni reloj).
 * Fuente: GUIA_SISTEMA_WEB_SIGFAR.md lote A4, RF-11, RF-12, W04 3 y 4.
 */
import { FACTOR_REPOSICION } from '../config/constantes.js';

export const ORDEN_PENDIENTE = 'PENDIENTE';
export const ORDEN_PARCIAL = 'PARCIAL';
export const ORDEN_RECIBIDA = 'RECIBIDA';
export const ORDEN_CANCELADA = 'CANCELADA';

/** Una orden admite recepciones o cancelacion mientras no este cerrada. */
export const ordenAbierta = (estado: string): boolean => estado === ORDEN_PENDIENTE || estado === ORDEN_PARCIAL;

const redondear = (valor: number, decimales: number): number => {
  const factor = 10 ** decimales;
  return Math.round(valor * factor) / factor;
};

/** Margen sobre el costo: (precio de venta - costo) / costo. Sin costo conocido no hay margen. */
export const margen = (precioVenta: number, costo: number | null): number | null =>
  costo !== null && costo > 0 ? redondear((precioVenta - costo) / costo, 4) : null;

/** Numero visible de la orden: se deriva del id y del anio de creacion, asi nunca se repite. */
export const numeroOrden = (id: number, creada: Date): string => `OC-${creada.getUTCFullYear()}-${String(id).padStart(6, '0')}`;

export const totalOrden = (items: readonly { cantidad: number; costoUnitario: number }[]): number =>
  redondear(items.reduce((suma, i) => suma + i.cantidad * i.costoUnitario, 0), 2);

export interface EntradaSugerencia {
  stockDisponible: number;
  /** Unidades ya pedidas y todavia no recibidas (ordenes abiertas hacia esa sucursal). */
  enCamino: number;
  puntoReorden: number;
}

/**
 * Cantidad a pedir: si lo disponible mas lo que viene en camino no pasa del punto de reorden,
 * se pide hasta llegar a FACTOR_REPOSICION veces ese punto. Lo que ya viene en camino evita pedir dos veces.
 */
export const cantidadSugerida = ({ stockDisponible, enCamino, puntoReorden }: EntradaSugerencia): number => {
  if (puntoReorden <= 0) return 0;
  const cubierto = stockDisponible + enCamino;
  return cubierto <= puntoReorden ? FACTOR_REPOSICION * puntoReorden - cubierto : 0;
};

export interface LoteParaCosto {
  id: number;
  stockActual: number;
  costoUnitario: number;
}

/**
 * Costo de referencia de un medicamento para calcular su margen: promedio ponderado por unidades en stock.
 * Si no queda stock se usa el costo del lote mas reciente; si nunca hubo lotes no hay costo.
 */
export const costoReferencia = (lotes: readonly LoteParaCosto[]): number | null => {
  const conStock = lotes.filter((l) => l.stockActual > 0);
  if (conStock.length > 0) {
    const unidades = conStock.reduce((s, l) => s + l.stockActual, 0);
    return redondear(conStock.reduce((s, l) => s + l.stockActual * l.costoUnitario, 0) / unidades, 2);
  }
  const reciente = [...lotes].sort((a, b) => b.id - a.id)[0];
  return reciente ? reciente.costoUnitario : null;
};
