import { describe, expect, it } from 'vitest';
import { NIVELES, coincide, formatear, parsearDesde, parsearLinea, resumir, type LineaLog } from '../scripts/logs-lib.js';

const linea = (extra: Partial<LineaLog> = {}): LineaLog => ({ level: 30, time: '2026-11-16T10:00:00.000Z', msg: 'hola', modulo: 'http', ...extra });

describe('CLI de logs (logica)', () => {
  it('parsea JSON valido e ignora lineas cortadas o ajenas', () => {
    expect(parsearLinea(JSON.stringify(linea()))?.msg).toBe('hola');
    expect(parsearLinea('{"level":30,"msg":"cortada')).toBeNull();
    expect(parsearLinea('texto suelto')).toBeNull();
    expect(parsearLinea('{"sin":"nivel"}')).toBeNull();
  });

  it('--desde acepta 30m, 2h, 1d y fechas ISO; rechaza lo invalido', () => {
    const ahora = new Date('2026-11-16T12:00:00Z');
    expect(parsearDesde('30m', ahora).toISOString()).toBe('2026-11-16T11:30:00.000Z');
    expect(parsearDesde('2h', ahora).toISOString()).toBe('2026-11-16T10:00:00.000Z');
    expect(parsearDesde('1d', ahora).toISOString()).toBe('2026-11-15T12:00:00.000Z');
    expect(parsearDesde('2026-11-16T09:00:00Z').toISOString()).toBe('2026-11-16T09:00:00.000Z');
    expect(() => parsearDesde('ayer')).toThrow(/invalido/);
  });

  it('filtra por nivel, requestId, modulo, usuario, texto y lentitud', () => {
    const l = linea({ level: 40, req: { id: 'abc' }, usuarioId: 3, lenta: true, msg: 'GET /api/x 200' });
    expect(coincide(l, { nivelMinimo: NIVELES.warn })).toBe(true);
    expect(coincide(l, { nivelMinimo: NIVELES.error })).toBe(false);
    expect(coincide(l, { id: 'abc' })).toBe(true);
    expect(coincide(l, { id: 'otro' })).toBe(false);
    expect(coincide(linea({ req: { id: '12345678-aaaa-bbbb' } }), { id: '12345678' })).toBe(true);
    expect(coincide(linea({ idPeticion: 'abc' }), { id: 'abc' })).toBe(true);
    expect(coincide(l, { modulo: 'auth' })).toBe(false);
    expect(coincide(l, { usuarioId: 3 })).toBe(true);
    expect(coincide(l, { texto: 'API/X' })).toBe(true);
    expect(coincide(l, { soloLentas: true })).toBe(true);
    expect(coincide(linea(), { soloLentas: true })).toBe(false);
    expect(coincide(l, { desde: new Date('2026-11-16T11:00:00Z') })).toBe(false);
  });

  it('da formato legible con requestId corto y la pila del error', () => {
    const texto = formatear(linea({ level: 50, req: { id: '12345678-aaaa' }, err: { type: 'Error', message: 'boom', stack: 'Error: boom\n  at x' }, codigo: 'X' }));
    expect(texto).toContain('ERROR');
    expect(texto).toContain('#12345678');
    expect(texto).toContain('[http] hola');
    expect(texto).toContain('{"codigo":"X"}');
    expect(texto).toContain('    Error: boom');
    expect(formatear(linea(), false)).not.toContain('\x1b[');
    expect(formatear(linea(), true)).toContain('\x1b[');
  });

  it('resume niveles, estados, rutas lentas y errores frecuentes', () => {
    const http = (ms: number, url: string, estado: number) =>
      linea({ level: estado >= 500 ? 50 : 30, duracionMs: ms, req: { method: 'GET', url }, res: { statusCode: estado } });
    const r = resumir([
      http(50, '/api/a', 200),
      http(1500, '/api/b?x=1', 200),
      http(20, '/api/c', 500),
      linea({ level: 50, modulo: 'errorHandler', msg: 'Error no controlado', err: { message: 'boom' } }),
      linea({ level: 50, modulo: 'errorHandler', msg: 'Error no controlado', err: { message: 'boom' } }),
    ]);
    expect(r.total).toBe(5);
    expect(r.porNivel).toMatchObject({ INFO: 2, ERROR: 3 });
    expect(r.porEstado).toEqual({ 200: 2, 500: 1 });
    expect(r.masLentas[0]).toEqual({ ruta: 'GET /api/b', ms: 1500 });
    expect(r.erroresFrecuentes[0]).toEqual({ mensaje: 'boom', veces: 2 });
  });
});
