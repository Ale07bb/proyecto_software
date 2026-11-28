/**
 * Reglas puras del inventario farmaceutico (sin base de datos, sin reloj): por eso son faciles de probar.
 * Fuente: AGENTS.md y skill sigfar-fefo-inventory-engine; RF-03 a RF-06.
 */
import { DIAS_SEMAFORO_AMARILLO, DIAS_SEMAFORO_ROJO, MESES_MINIMOS_VIDA_UTIL } from '../config/constantes.js';
import { diasEntre, sumarMeses, type FechaIso } from '../shared/fechas.js';

export type Semaforo = 'VENCIDO' | 'ROJO' | 'AMARILLO' | 'VERDE';
export const ESTADO_VIGENTE = 'VIGENTE';
export const ESTADO_CUARENTENA = 'CUARENTENA_BAJA';

/** Semaforo (RF-05): vencido si vence hoy o antes; rojo < 30 dias; amarillo de 30 a 90; verde > 90. */
export const semaforo = (vencimiento: FechaIso, hoy: FechaIso): Semaforo => {
  const dias = diasEntre(hoy, vencimiento);
  if (dias <= 0) return 'VENCIDO';
  if (dias < DIAS_SEMAFORO_ROJO) return 'ROJO';
  return dias <= DIAS_SEMAFORO_AMARILLO ? 'AMARILLO' : 'VERDE';
};

/** Fecha minima de vencimiento que se acepta en la recepcion: hoy + 6 meses. */
export const vencimientoMinimoAceptado = (hoy: FechaIso): FechaIso => sumarMeses(hoy, MESES_MINIMOS_VIDA_UTIL);

/** Regla de recepcion (RF-03): se rechaza todo lote con menos de 6 meses de vida util (incluye los ya vencidos). */
export const vidaUtilSuficiente = (vencimiento: FechaIso, hoy: FechaIso): boolean => vencimiento >= vencimientoMinimoAceptado(hoy);

export interface LoteParaFefo {
  id: number;
  fechaVencimiento: FechaIso;
  stockActual: number;
  estado: string;
}

/** Un lote se puede despachar si esta vigente, tiene stock y no vence hoy ni antes. */
export const esDespachable = (lote: LoteParaFefo, hoy: FechaIso): boolean =>
  lote.estado === ESTADO_VIGENTE && lote.stockActual > 0 && lote.fechaVencimiento > hoy;

export const stockDespachable = (lotes: readonly LoteParaFefo[], hoy: FechaIso): number =>
  lotes.filter((l) => esDespachable(l, hoy)).reduce((suma, l) => suma + l.stockActual, 0);

export interface Asignacion {
  loteId: number;
  cantidad: number;
}

export interface PlanFefo {
  asignaciones: Asignacion[];
  /** Unidades que no se pudieron cubrir (0 si alcanza el stock). */
  faltante: number;
}

/**
 * FEFO (RF-04): primero se despacha el lote que vence antes. Si un lote no alcanza se completa con el siguiente.
 * Empata por id para que el resultado sea siempre el mismo.
 */
export const planificarFefo = (lotes: readonly LoteParaFefo[], cantidad: number, hoy: FechaIso): PlanFefo => {
  const ordenados = lotes
    .filter((l) => esDespachable(l, hoy))
    .sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento) || a.id - b.id);
  const asignaciones: Asignacion[] = [];
  let pendiente = cantidad;
  for (const lote of ordenados) {
    if (pendiente === 0) break;
    const tomar = Math.min(lote.stockActual, pendiente);
    asignaciones.push({ loteId: lote.id, cantidad: tomar });
    pendiente -= tomar;
  }
  return { asignaciones, faltante: pendiente };
};
