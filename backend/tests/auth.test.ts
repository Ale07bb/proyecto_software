import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { CLAVE, montar } from './fakes.js';
import { MAX_INTENTOS, MINUTOS_BLOQUEO } from '../src/services/auth.service.js';
import { codigoTotp, generarSecreto } from '../src/shared/totp.js';

const login = (app: ReturnType<typeof montar>['app'], email: string, password: string) =>
  request(app).post('/api/auth/login').send({ email, password });

describe('CP-01 Autenticacion correcta', () => {
  it('entrega un token JWT y los datos del usuario sin informacion de seguridad', async () => {
    const { app, agregarUsuario, registros } = montar();
    agregarUsuario('AUXILIAR_FARMACIA', 'aux@test.com');
    const res = await login(app, 'AUX@test.com', CLAVE);
    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('OK');
    expect(res.body.token.split('.')).toHaveLength(3);
    expect(res.body.usuario.rol).toBe('AUXILIAR_FARMACIA');
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|totpSecreto/);
    expect(registros.some((r) => r.accion === 'LOGIN_OK')).toBe(true);
  });

  it('GET /auth/me devuelve la sesion y exige token', async () => {
    const { app, agregarUsuario } = montar();
    agregarUsuario('AUXILIAR_FARMACIA', 'aux@test.com');
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const { body } = await login(app, 'aux@test.com', CLAVE);
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.token}`);
    expect(me.body.email).toBe('aux@test.com');
  });

  it('un token manipulado o de otro tipo es rechazado', async () => {
    const { app, agregarUsuario, tokens } = montar();
    const u = agregarUsuario('AUXILIAR_FARMACIA', 'aux@test.com');
    expect((await request(app).get('/api/auth/me').set('Authorization', 'Bearer abc.def.ghi')).status).toBe(401);
    const temporal = tokens.emitir(u.id, 'verificar'); // token de paso intermedio: no abre sesion
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${temporal}`)).status).toBe(401);
  });

  it('un usuario desactivado pierde el acceso aunque tenga token', async () => {
    const { app, agregarUsuario, mapaUsuarios } = montar();
    const u = agregarUsuario('AUXILIAR_FARMACIA', 'aux@test.com');
    const { body } = await login(app, 'aux@test.com', CLAVE);
    mapaUsuarios.get(u.id)!.estado = 'INACTIVO';
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.token}`)).status).toBe(401);
  });
});

describe('CP-02 Bloqueo por intentos fallidos', () => {
  it(`bloquea la cuenta ${MINUTOS_BLOQUEO} minutos tras ${MAX_INTENTOS} intentos y la libera despues`, async () => {
    let ahora = new Date('2026-11-16T10:00:00Z');
    const { app, agregarUsuario, registros } = montar(() => ahora);
    agregarUsuario('AUXILIAR_FARMACIA', 'aux@test.com');

    for (let i = 0; i < MAX_INTENTOS; i++) {
      const r = await login(app, 'aux@test.com', 'Incorrecta#1234');
      expect(r.status).toBe(401);
    }
    // Aunque ahora la clave sea correcta, la cuenta esta bloqueada.
    const bloqueada = await login(app, 'aux@test.com', CLAVE);
    expect(bloqueada.status).toBe(423);
    expect(bloqueada.body.codigo).toBe('CUENTA_BLOQUEADA');
    expect(registros.some((r) => r.accion === 'CUENTA_BLOQUEADA')).toBe(true);

    ahora = new Date(ahora.getTime() + (MINUTOS_BLOQUEO + 1) * 60_000);
    expect((await login(app, 'aux@test.com', CLAVE)).status).toBe(200);
  });

  it('un acierto antes del limite reinicia el contador', async () => {
    const { app, agregarUsuario, mapaUsuarios } = montar();
    const u = agregarUsuario('AUXILIAR_FARMACIA', 'aux@test.com');
    await login(app, 'aux@test.com', 'Incorrecta#1234');
    await login(app, 'aux@test.com', 'Incorrecta#1234');
    await login(app, 'aux@test.com', CLAVE);
    expect(mapaUsuarios.get(u.id)!.intentosFallidos).toBe(0);
  });

  it('no revela si el correo existe', async () => {
    const { app, agregarUsuario } = montar();
    agregarUsuario('AUXILIAR_FARMACIA', 'aux@test.com');
    const a = await login(app, 'noexiste@test.com', CLAVE);
    const b = await login(app, 'aux@test.com', 'Incorrecta#1234');
    expect(a.status).toBe(401);
    // Mismo cuerpo salvo el codigo de soporte (cambia en cada peticion): no se revela si el correo existe.
    expect({ ...a.body, idPeticion: undefined }).toEqual({ ...b.body, idPeticion: undefined });
  });

  it('valida el formato de la peticion', async () => {
    const { app } = montar();
    expect((await login(app, 'no-es-correo', CLAVE)).status).toBe(400);
  });
});

describe('Doble autenticacion (TOTP)', () => {
  it('un rol sensible debe activar 2FA y luego usarla para entrar', async () => {
    const { app, agregarUsuario, registros } = montar();
    agregarUsuario('CONTADOR', 'cont@test.com');

    // 1. Primer ingreso: obliga a enrolar.
    const paso1 = await login(app, 'cont@test.com', CLAVE);
    expect(paso1.body.estado).toBe('REQUIERE_ENROLAR_2FA');
    const temporal = paso1.body.tokenTemporal as string;
    // El token temporal no sirve para nada mas.
    expect((await request(app).get('/api/bitacora').set('Authorization', `Bearer ${temporal}`)).status).toBe(401);

    // 2. Activar: entrega secreto y QR.
    const activar = await request(app).post('/api/auth/2fa/activar').set('Authorization', `Bearer ${temporal}`);
    expect(activar.status).toBe(200);
    expect(activar.body.qr).toMatch(/^data:image\/png;base64,/);
    const secreto = activar.body.secreto as string;

    // 3. Confirmar con un codigo incorrecto y luego con el correcto.
    const mal = await request(app).post('/api/auth/2fa/confirmar').set('Authorization', `Bearer ${temporal}`).send({ codigo: '000000' });
    expect(mal.status).toBe(401);
    const ok = await request(app).post('/api/auth/2fa/confirmar').set('Authorization', `Bearer ${temporal}`).send({ codigo: codigoTotp(secreto) });
    expect(ok.body.estado).toBe('OK');
    expect(ok.body.token).toBeTruthy();
    expect(registros.some((r) => r.accion === '2FA_ACTIVADO')).toBe(true);

    // 4. Siguiente ingreso: pide el codigo.
    const paso2 = await login(app, 'cont@test.com', CLAVE);
    expect(paso2.body.estado).toBe('REQUIERE_2FA');
    const t2 = paso2.body.tokenTemporal as string;
    const fallo = await request(app).post('/api/auth/2fa/verificar').set('Authorization', `Bearer ${t2}`).send({ codigo: '123456' });
    expect(fallo.status).toBe(401);
    const exito = await request(app).post('/api/auth/2fa/verificar').set('Authorization', `Bearer ${t2}`).send({ codigo: codigoTotp(secreto) });
    expect(exito.body.estado).toBe('OK');
    expect(exito.body.usuario.totpActivo).toBe(true);
  });

  it('los codigos 2FA incorrectos tambien bloquean la cuenta', async () => {
    const { app, agregarUsuario } = montar();
    agregarUsuario('CONTADOR', 'cont@test.com', { totpActivo: true, totpSecreto: generarSecreto() });
    const t = (await login(app, 'cont@test.com', CLAVE)).body.tokenTemporal as string;
    for (let i = 0; i < MAX_INTENTOS; i++) {
      await request(app).post('/api/auth/2fa/verificar').set('Authorization', `Bearer ${t}`).send({ codigo: '000000' });
    }
    const r = await request(app).post('/api/auth/2fa/verificar').set('Authorization', `Bearer ${t}`).send({ codigo: '000000' });
    expect(r.status).toBe(423);
  });

  it('un usuario comun puede activar 2FA de forma voluntaria', async () => {
    const { app, agregarUsuario } = montar();
    agregarUsuario('AUXILIAR_FARMACIA', 'aux@test.com');
    const token = (await login(app, 'aux@test.com', CLAVE)).body.token as string;
    const a = await request(app).post('/api/auth/2fa/activar').set('Authorization', `Bearer ${token}`);
    const c = await request(app).post('/api/auth/2fa/confirmar').set('Authorization', `Bearer ${token}`).send({ codigo: codigoTotp(a.body.secreto) });
    expect(c.body.estado).toBe('ACTIVADO');
  });
});
