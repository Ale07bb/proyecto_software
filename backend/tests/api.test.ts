import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { CLAVE, montar } from './fakes.js';

describe('API general', () => {
  const { app, agregarUsuario } = montar();
  agregarUsuario('AUXILIAR_FARMACIA', 'aux@test.com');

  it('GET /api/health responde ok sin autenticacion', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('ok');
  });

  it('no expone x-powered-by y aplica cabeceras de seguridad', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('rutas inexistentes devuelven 404', async () => {
    expect((await request(app).get('/api/nada')).status).toBe(404);
  });

  it('las sucursales exigen sesion', async () => {
    expect((await request(app).get('/api/sucursales')).status).toBe(401);
    const login = await request(app).post('/api/auth/login').send({ email: 'aux@test.com', password: CLAVE });
    const lista = await request(app).get('/api/sucursales').set('Authorization', `Bearer ${login.body.token}`);
    expect(lista.status).toBe(200);
    expect(lista.body).toHaveLength(2);
    expect((await request(app).get('/api/sucursales/99').set('Authorization', `Bearer ${login.body.token}`)).status).toBe(404);
    const mala = await request(app).get('/api/sucursales/abc').set('Authorization', `Bearer ${login.body.token}`);
    expect(mala.status).toBe(400);
    expect(mala.body.codigo).toBe('VALIDACION');
  });
});
