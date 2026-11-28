import { describe, expect, it } from 'vitest';
import { cantidadSugerida, costoReferencia, margen, numeroOrden, ordenAbierta, totalOrden } from '../src/services/compras.reglas.js';
import { crearBusEventos } from '../src/shared/eventos.js';
import pino from 'pino';

describe('A4 - reglas puras de compras', () => {
  it('el margen es (precio - costo) / costo', () => {
    expect(margen(10, 7)).toBe(0.4286);
    expect(margen(5, 5)).toBe(0);
    expect(margen(4, 5)).toBe(-0.2);
  });

  it('sin costo conocido no hay margen (y no se divide por cero)', () => {
    expect(margen(10, null)).toBeNull();
    expect(margen(10, 0)).toBeNull();
  });

  it('el numero de orden se deriva del id y del anio de creacion', () => {
    expect(numeroOrden(12, new Date('2026-11-16T15:00:00Z'))).toBe('OC-2026-000012');
  });

  it('el total de la orden suma cantidad por costo con 2 decimales', () => {
    expect(totalOrden([{ cantidad: 10, costoUnitario: 1.15 }, { cantidad: 3, costoUnitario: 2.1 }])).toBe(17.8);
    expect(totalOrden([])).toBe(0);
  });

  it('solo las ordenes PENDIENTE y PARCIAL siguen abiertas', () => {
    expect(['PENDIENTE', 'PARCIAL'].every(ordenAbierta)).toBe(true);
    expect(['RECIBIDA', 'CANCELADA'].some(ordenAbierta)).toBe(false);
  });

  describe('cantidad sugerida de reposicion', () => {
    it('no sugiere nada si lo disponible supera el punto de reorden', () => {
      expect(cantidadSugerida({ stockDisponible: 21, enCamino: 0, puntoReorden: 20 })).toBe(0);
    });

    it('en el punto de reorden pide hasta 2 veces ese punto', () => {
      expect(cantidadSugerida({ stockDisponible: 20, enCamino: 0, puntoReorden: 20 })).toBe(20);
      expect(cantidadSugerida({ stockDisponible: 0, enCamino: 0, puntoReorden: 20 })).toBe(40);
    });

    it('lo que ya viene en camino se descuenta y evita pedir dos veces', () => {
      expect(cantidadSugerida({ stockDisponible: 4, enCamino: 10, puntoReorden: 20 })).toBe(26);
      expect(cantidadSugerida({ stockDisponible: 4, enCamino: 40, puntoReorden: 20 })).toBe(0);
    });

    it('sin punto de reorden definido no se sugiere nada', () => {
      expect(cantidadSugerida({ stockDisponible: 0, enCamino: 0, puntoReorden: 0 })).toBe(0);
    });
  });

  describe('costo de referencia', () => {
    it('es el promedio ponderado por unidades en stock', () => {
      expect(costoReferencia([{ id: 1, stockActual: 10, costoUnitario: 2 }, { id: 2, stockActual: 30, costoUnitario: 4 }])).toBe(3.5);
    });

    it('ignora los lotes sin stock mientras haya otros con unidades', () => {
      expect(costoReferencia([{ id: 1, stockActual: 0, costoUnitario: 9 }, { id: 2, stockActual: 5, costoUnitario: 4 }])).toBe(4);
    });

    it('sin stock usa el costo del lote mas reciente; sin lotes no hay costo', () => {
      expect(costoReferencia([{ id: 1, stockActual: 0, costoUnitario: 2 }, { id: 7, stockActual: 0, costoUnitario: 3 }])).toBe(3);
      expect(costoReferencia([])).toBeNull();
    });
  });
});

describe('Bus de eventos (patron Observer)', () => {
  const silencioso = pino({ level: 'silent' });

  it('avisa a todos los suscriptores', async () => {
    const bus = crearBusEventos(silencioso);
    const vistos: string[] = [];
    bus.suscribir('compra.recibida', (e) => void vistos.push(`a:${e.numero}`));
    bus.suscribir('compra.recibida', async (e) => void vistos.push(`b:${e.numero}`));
    await bus.emitir('compra.recibida', { ordenId: 1, numero: 'OC-2026-000001', proveedorId: 1, sucursalId: 1, fecha: new Date(), total: 10, lineas: [] });
    expect(vistos).toEqual(['a:OC-2026-000001', 'b:OC-2026-000001']);
  });

  it('el error de un suscriptor se registra y no impide avisar a los demas ni falla al emisor', async () => {
    const lineas: string[] = [];
    const bus = crearBusEventos(pino({ level: 'trace' }, { write: (l: string) => void lineas.push(l) }));
    let llego = false;
    bus.suscribir('compra.recibida', () => { throw new Error('asiento contable fallo'); });
    bus.suscribir('compra.recibida', () => { llego = true; });
    await expect(bus.emitir('compra.recibida', { ordenId: 1, numero: 'X', proveedorId: 1, sucursalId: 1, fecha: new Date(), total: 0, lineas: [] })).resolves.toBeUndefined();
    expect(llego).toBe(true);
    expect(lineas.join('')).toContain('Un suscriptor del evento fallo');
  });
});
