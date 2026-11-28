import { describe, expect, it } from 'vitest';
import { planificarFefo, type LoteParaFefo } from '../src/services/inventario.reglas.js';
import { crearFirmador } from '../src/shared/firma.js';

const HOY = '2026-11-20';

const lote = (
  id: number,
  fechaVencimiento: string,
  stockActual: number,
  estado = 'VIGENTE',
): LoteParaFefo => ({ id, fechaVencimiento, stockActual, estado });

describe('Caja Blanca: Transferencias y Motor FEFO (RF-04 / RF-07)', () => {
  it('selecciona primero el lote vigente con fecha de vencimiento más próxima', () => {
    const lotes = [
      lote(1, '2027-05-10', 100),
      lote(2, '2026-12-15', 50),
      lote(3, '2027-01-20', 80),
    ];
    const plan = planificarFefo(lotes, 20, HOY);
    expect(plan.faltante).toBe(0);
    expect(plan.asignaciones).toEqual([{ loteId: 2, cantidad: 20 }]);
  });

  it('excluye lotes vencidos o en estado no despachable/cuarentena', () => {
    const lotes = [
      lote(1, '2026-11-19', 40), // vencido ayer
      lote(2, '2026-11-20', 30), // vence hoy (ya no despachable)
      lote(3, '2027-04-01', 50, 'CUARENTENA_BAJA'), // en cuarentena
      lote(4, '2027-08-15', 25, 'VIGENTE'), // unico valido
    ];
    const plan = planificarFefo(lotes, 20, HOY);
    expect(plan.faltante).toBe(0);
    expect(plan.asignaciones).toEqual([{ loteId: 4, cantidad: 20 }]);
  });

  it('fracciona automáticamente en 2 lotes cuando la cantidad solicitada supera el primer lote', () => {
    const lotes = [
      lote(10, '2027-01-15', 15),
      lote(20, '2027-03-20', 50),
    ];
    const plan = planificarFefo(lotes, 25, HOY);
    expect(plan.faltante).toBe(0);
    expect(plan.asignaciones).toEqual([
      { loteId: 10, cantidad: 15 },
      { loteId: 20, cantidad: 10 },
    ]);
  });

  it('verifica firma criptográfica HMAC-SHA256 válida en la Guía de Remisión', () => {
    const firmador = crearFirmador('clave-secreta-auditoria-sigfar-32-caracteres');
    const guia = {
      numero: 'GR-2026-000042',
      fechaDespacho: '2026-11-20T10:00:00.000Z',
      origenId: 1,
      destinoId: 2,
      lotes: [{ medicamentoId: 5, loteId: 10, cantidad: 15 }],
    };
    const firma = firmador.firmar(guia);
    expect(firma).toHaveLength(64);
    expect(firmador.verificar(guia, firma)).toBe(true);
  });

  it('rechaza alteración o manipulación en la Guía de Remisión (integridad inviolable)', () => {
    const firmador = crearFirmador('clave-secreta-auditoria-sigfar-32-caracteres');
    const guiaOriginal = {
      numero: 'GR-2026-000042',
      fechaDespacho: '2026-11-20T10:00:00.000Z',
      origenId: 1,
      destinoId: 2,
      lotes: [{ medicamentoId: 5, loteId: 10, cantidad: 15 }],
    };
    const firma = firmador.firmar(guiaOriginal);
    const guiaAlterada = { ...guiaOriginal, lotes: [{ medicamentoId: 5, loteId: 10, cantidad: 50 }] };
    expect(firmador.verificar(guiaAlterada, firma)).toBe(false);
  });
});
