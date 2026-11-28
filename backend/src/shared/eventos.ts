import type { Logger } from 'pino';

/** Una compra recibida: la contabilidad (lote A6) la consumira para generar el asiento de compra. */
export interface CompraRecibida {
  ordenId: number;
  numero: string;
  proveedorId: number;
  sucursalId: number;
  fecha: Date;
  /** Valor de lo recibido en esta recepcion (cantidad x costo de cada linea). */
  total: number;
  lineas: { medicamentoId: number; numeroLote: string; cantidad: number; costoUnitario: number }[];
}

/** Una venta confirmada o anulada: A6 generara el asiento (la anulacion, el asiento inverso). */
export interface VentaEvento {
  ventaId: number;
  nroFactura: string;
  sucursalId: number;
  fecha: Date;
  totalBruto: number;
  iva: number;
  it: number;
  totalNeto: number;
  /** Costo de lo vendido (unidades x costo del lote de origen): base del costo de ventas. */
  costoVentas: number;
}

/** Catalogo de eventos de dominio: un solo lugar donde se declara quien emite que (patron Observer). */
export interface EventosDelSistema {
  'compra.recibida': CompraRecibida;
  'venta.confirmada': VentaEvento;
  'venta.anulada': VentaEvento;
}

export type Manejador<T> = (evento: T) => void | Promise<void>;

export interface BusEventos {
  suscribir<K extends keyof EventosDelSistema>(tipo: K, manejador: Manejador<EventosDelSistema[K]>): void;
  /** Avisa a todos los suscriptores. Nunca falla: el error de un suscriptor se registra y no deshace la operacion que ya termino. */
  emitir<K extends keyof EventosDelSistema>(tipo: K, evento: EventosDelSistema[K]): Promise<void>;
}

export const crearBusEventos = (log: Logger): BusEventos => {
  const suscriptores = new Map<keyof EventosDelSistema, Manejador<never>[]>();
  return {
    suscribir: (tipo, manejador) => {
      suscriptores.set(tipo, [...(suscriptores.get(tipo) ?? []), manejador as Manejador<never>]);
    },
    emitir: async (tipo, evento) => {
      const manejadores = (suscriptores.get(tipo) ?? []) as Manejador<typeof evento>[];
      const resultados = await Promise.allSettled(manejadores.map(async (m) => m(evento)));
      for (const r of resultados) {
        if (r.status === 'rejected') log.error({ err: r.reason as unknown, evento: tipo }, 'Un suscriptor del evento fallo');
      }
    },
  };
};
