import { ZONA_HORARIA } from '../config/constantes.js';

/**
 * Las fechas de negocio (vencimiento, fabricacion) viajan como texto "AAAA-MM-DD": sin hora ni zona,
 * se comparan como texto y no cambian de dia por un desfase horario.
 */
export type FechaIso = string;

const FORMATO_LOCAL = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_HORARIA, year: 'numeric', month: '2-digit', day: '2-digit' });

/** "Hoy" segun el reloj recibido, en la zona horaria del negocio (Bolivia). */
export const fechaLocal = (instante: Date): FechaIso => FORMATO_LOCAL.format(instante);

export const aUtc = (fecha: FechaIso): Date => new Date(`${fecha}T00:00:00Z`);
export const aFechaIso = (fecha: Date): FechaIso => fecha.toISOString().slice(0, 10);

const MS_POR_DIA = 86_400_000;
export const diasEntre = (desde: FechaIso, hasta: FechaIso): number =>
  Math.round((aUtc(hasta).getTime() - aUtc(desde).getTime()) / MS_POR_DIA);

/** Suma meses de calendario; si el dia no existe en el mes destino (31 de agosto + 6) cae al ultimo dia del mes. */
export const sumarMeses = (fecha: FechaIso, meses: number): FechaIso => {
  const d = aUtc(fecha);
  const dia = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + meses);
  if (d.getUTCDate() !== dia) d.setUTCDate(0);
  return aFechaIso(d);
};
