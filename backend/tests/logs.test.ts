import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { CLAVE, montar } from './fakes.js';

describe('Observabilidad: logs, requestId y salud', () => {
  it('cada respuesta trae X-Request-Id y respeta el que envia el cliente', async () => {
    const { app } = montar();
    const generado = await request(app).get('/api/nada');
    expect(generado.headers['x-request-id']).toMatch(/^[\w-]{8,64}$/);
    const propio = await request(app).get('/api/nada').set('X-Request-Id', 'cliente-abc-12345');
    expect(propio.headers['x-request-id']).toBe('cliente-abc-12345');
    // Un valor invalido (inyeccion de saltos de linea, demasiado corto) se reemplaza.
    const invalido = await request(app).get('/api/nada').set('X-Request-Id', 'x');
    expect(invalido.headers['x-request-id']).not.toBe('x');
  });

  it('el error devuelve el codigo de soporte igual al requestId y queda en el log', async () => {
    const { app, lineasLog } = montar();
    const res = await request(app).get('/api/nada');
    expect(res.body.idPeticion).toBe(res.headers['x-request-id']);
    const linea = lineasLog.find((l) => (l.req as { id: string } | undefined)?.id === res.body.idPeticion);
    expect(linea).toMatchObject({ level: 40, modulo: 'http', res: { statusCode: 404 } });
  });

  it('un error inesperado se registra con la pila y no se filtra al cliente', async () => {
    const { app, lineasLog, tokens, mapaUsuarios, agregarUsuario } = montar();
    const u = agregarUsuario('AUXILIAR_FARMACIA', 'boom@test.com');
    // Fuerza un fallo no controlado: la sesion revalida contra el repositorio, que ahora explota.
    mapaUsuarios.get = () => { throw new Error('fallo-interno-secreto'); };
    const token = tokens.emitir(u.id, 'acceso');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(500);
    expect(res.body.mensaje).toBe('Error interno del servidor');
    expect(JSON.stringify(res.body)).not.toContain('fallo-interno-secreto');
    const linea = lineasLog.find((l) => l.msg === 'Error no controlado');
    expect(linea).toMatchObject({ level: 50, modulo: 'errorHandler' });
    expect((linea!.err as { stack: string }).stack).toContain('fallo-interno-secreto');
  });

  it('nunca escribe contrasenas ni tokens en el log', async () => {
    const { app, lineasLog } = montar();
    await request(app).post('/api/auth/login').send({ email: 'x@test.com', password: 'Secreta#Prueba2026' }).set('Authorization', 'Bearer token-super-secreto');
    const todo = JSON.stringify(lineasLog);
    expect(todo).not.toContain('Secreta#Prueba2026');
    expect(todo).not.toContain('token-super-secreto');
  });

  it('las peticiones 4xx se registran como warn con el motivo y el usuario', async () => {
    const { app, lineasLog, agregarUsuario } = montar();
    agregarUsuario('AUXILIAR_FARMACIA', 'aux2@test.com');
    const login = await request(app).post('/api/auth/login').send({ email: 'aux2@test.com', password: CLAVE });
    await request(app).get('/api/usuarios').set('Authorization', `Bearer ${login.body.token}`);
    expect(lineasLog.find((l) => l.codigo === 'SIN_PERMISO')).toMatchObject({ level: 40, modulo: 'negocio' });
    const http = lineasLog.find((l) => l.msg === 'GET /api/usuarios 403');
    expect(http).toMatchObject({ level: 40, rol: 'AUXILIAR_FARMACIA' });
    expect(typeof http!.duracionMs).toBe('number');
  });

  it('/health no ensucia el log; /health/ready informa del estado de la base', async () => {
    const { app, lineasLog } = montar();
    await request(app).get('/api/health');
    expect(lineasLog.filter((l) => String(l.msg).includes('/api/health'))).toHaveLength(0);
    const listo = await request(app).get('/api/health/ready');
    expect(listo.status).toBe(200);
    expect(listo.body).toMatchObject({ estado: 'ok', base: { ok: true } });
    const caida = await request(montar(undefined, { baseCaida: true }).app).get('/api/health/ready');
    expect(caida.status).toBe(503);
    expect(caida.body).toMatchObject({ estado: 'degradado', base: { ok: false, error: 'conexion rechazada' } });
  });

  it('POST /logs/cliente guarda el error del navegador sin exigir sesion y valida el cuerpo', async () => {
    const { app, lineasLog } = montar();
    const ok = await request(app).post('/api/logs/cliente').send({ nivel: 'error', mensaje: 'TypeError: x is undefined', origen: 'ErrorBoundary', url: '/usuarios' });
    expect(ok.status).toBe(204);
    expect(lineasLog.find((l) => l.modulo === 'cliente')).toMatchObject({ level: 50, msg: 'TypeError: x is undefined', origen: 'ErrorBoundary' });
    expect((await request(app).post('/api/logs/cliente').send({ nivel: 'fatal', mensaje: 'x' })).status).toBe(400);
    expect((await request(app).post('/api/logs/cliente').send({ nivel: 'error', mensaje: 'x'.repeat(501) })).status).toBe(400);
  });
});
