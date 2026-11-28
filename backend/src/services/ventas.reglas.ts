/**
 * Reglas puras de venta (sin base de datos ni reloj). Trabajan en centavos enteros para que los totales nunca
 * tengan errores de coma flotante. Fuente: AGENTS.md, RF-08 a RF-10, skill accounting-ley843-audit.
 */
import { TASA_IT, TASA_IVA } from '../config/constantes.js';

export const ESTADO_COMPLETADA = 'COMPLETADA';
export const ESTADO_ANULADA = 'ANULADA';

const aCentavos = (monto: number): number => Math.round(monto * 100);
const aMonto = (centavos: number): number => centavos / 100;

/** Subtotal de una linea: precio unitario x cantidad, exacto al centavo. */
export const subtotalLinea = (precioUnitario: number, cantidad: number): number => aMonto(aCentavos(precioUnitario) * cantidad);

export interface Totales {
  totalBruto: number;
  /** Debito fiscal IVA (13 % del precio, que ya lo incluye). */
  iva: number;
  /** Impuesto a las Transacciones (3 %): es un gasto, no se resta del cobro. */
  it: number;
  /** Venta neta de IVA: lo que queda como ingreso (87 %). */
  totalNeto: number;
}

export const calcularTotales = (subtotales: readonly number[]): Totales => {
  const bruto = subtotales.reduce((suma, s) => suma + aCentavos(s), 0);
  const iva = Math.round(bruto * TASA_IVA);
  return { totalBruto: aMonto(bruto), iva: aMonto(iva), it: aMonto(Math.round(bruto * TASA_IT)), totalNeto: aMonto(bruto - iva) };
};
