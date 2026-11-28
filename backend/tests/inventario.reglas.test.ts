import { describe, expect, it } from 'vitest';
import { aUtc, diasEntre, fechaLocal, sumarMeses } from '../src/shared/fechas.js';
import { esDespachable, planificarFefo, semaforo, stockDespachable, vencimientoMinimoAceptado, vidaUtilSuficiente, type LoteParaFefo } from '../src/services/inventario.reglas.js';

const HOY = '2026-11-16';
const lote = (id: number, fechaVencimiento: string, stockActual: number, estado = 'VIGENTE'): LoteParaFefo => ({ id, fechaVencimiento, stockActual, estado });

describe('Fechas de negocio', () => {
  it('"hoy" se calcula en hora de Bolivia, no en UTC', () => {
    // 01:00 UTC del 17/11 todavia es 16/11 21:00 en La Paz (UTC-4).
    expect(fechaLocal(new Date('2026-11-17T01:00:00Z'))).toBe('2026-11-16');
    expect(fechaLocal(new Date('2026-11-17T05:00:00Z'))).toBe('2026-11-17');
  });
  it('cuenta dias y suma meses de calendario (fin de mes incluido)', () => {
    expect(diasEntre('2026-11-16', '2026-12-16')).toBe(30);
    expect(diasEntre('2026-11-16', '2026-11-10')).toBe(-6);
    expect(sumarMeses('2026-11-16', 6)).toBe('2027-05-16');
    expect(sumarMeses('2026-08-31', 6)).toBe('2027-02-28');
    expect(sumarMeses('2027-08-31', 6)).toBe('2028-02-29'); // 2028 es bisiesto
    expect(aUtc('2026-11-16').toISOString()).toBe('2026-11-16T00:00:00.000Z');
  });
});

describe('Semaforo de vencimiento (RF-05)', () => {
  it.each([
    ['2026-11-15', 'VENCIDO'],
    ['2026-11-16', 'VENCIDO'], // vence hoy: ya no se vende
    ['2026-11-17', 'ROJO'],
    ['2026-12-15', 'ROJO'], // 29 dias
    ['2026-12-16', 'AMARILLO'], // 30 dias
    ['2027-02-14', 'AMARILLO'], // 90 dias
    ['2027-02-15', 'VERDE'], // 91 dias
  ])('vence %s -> %s', (vence, esperado) => {
    expect(semaforo(vence, HOY)).toBe(esperado);
  });
});

describe('Recepcion: vida util minima de 6 meses (RF-03)', () => {
  it('el minimo aceptado es hoy + 6 meses', () => {
    expect(vencimientoMinimoAceptado(HOY)).toBe('2027-05-16');
  });
  it.each([
    ['2027-05-15', false],
    ['2027-05-16', true], // justo 6 meses: se acepta
    ['2028-01-01', true],
    ['2026-01-01', false], // ya vencido
  ])('vence %s -> aceptado: %s', (vence, aceptado) => {
    expect(vidaUtilSuficiente(vence, HOY)).toBe(aceptado);
  });
});

describe('FEFO (RF-04)', () => {
  it('un lote es despachable solo si esta vigente, tiene stock y no vence hoy', () => {
    expect(esDespachable(lote(1, '2026-11-17', 5), HOY)).toBe(true);
    expect(esDespachable(lote(1, '2026-11-16', 5), HOY)).toBe(false);
    expect(esDespachable(lote(1, '2027-01-01', 0), HOY)).toBe(false);
    expect(esDespachable(lote(1, '2027-01-01', 5, 'CUARENTENA_BAJA'), HOY)).toBe(false);
  });

  it('despacha primero el que vence antes, aunque tenga menos stock', () => {
    const plan = planificarFefo([lote(1, '2027-06-01', 100), lote(2, '2027-01-01', 10)], 5, HOY);
    expect(plan).toEqual({ asignaciones: [{ loteId: 2, cantidad: 5 }], faltante: 0 });
  });

  it('si el primer lote no alcanza, completa con el siguiente', () => {
    const plan = planificarFefo([lote(1, '2027-06-01', 100), lote(2, '2027-01-01', 10)], 25, HOY);
    expect(plan.asignaciones).toEqual([{ loteId: 2, cantidad: 10 }, { loteId: 1, cantidad: 15 }]);
    expect(plan.faltante).toBe(0);
  });

  it('ignora vencidos, en cuarentena y agotados, y reporta el faltante', () => {
    const lotes = [lote(1, '2026-10-01', 50), lote(2, '2027-01-01', 5, 'CUARENTENA_BAJA'), lote(3, '2027-02-01', 0), lote(4, '2027-03-01', 4)];
    expect(planificarFefo(lotes, 10, HOY)).toEqual({ asignaciones: [{ loteId: 4, cantidad: 4 }], faltante: 6 });
    expect(stockDespachable(lotes, HOY)).toBe(4);
  });

  it('con igual vencimiento el resultado es siempre el mismo (desempata por id)', () => {
    const plan = planificarFefo([lote(9, '2027-01-01', 5), lote(3, '2027-01-01', 5)], 5, HOY);
    expect(plan.asignaciones).toEqual([{ loteId: 3, cantidad: 5 }]);
  });

  it('no modifica la lista recibida', () => {
    const lotes = [lote(1, '2027-06-01', 10), lote(2, '2027-01-01', 10)];
    planificarFefo(lotes, 5, HOY);
    expect(lotes.map((l) => l.id)).toEqual([1, 2]);
  });
});
