import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { CLAVE, montar } from './fakes.js';
import { codigoTotp, generarSecreto } from '../src/shared/totp.js';

async function conSesion(rol: Parameters<ReturnType<typeof montar>['agregarUsuario']>[0]) {
  const h = montar();
  const secreto = generarSecreto();
  h.agregarUsuario(rol, `${rol.toLowerCase()}@test.com`, ['ADMINISTRADOR', 'CONTADOR'].includes(rol) ? { totpActivo: true, totpSecreto: secreto } : {});
  const paso1 = await request(h.app).post('/api/auth/login').send({ email: `${rol.toLowerCase()}@test.com`, password: CLAVE });
  let token = paso1.body.token as string;
  if (paso1.body.estado === 'REQUIERE_2FA') {
    const r = await request(h.app).post('/api/auth/2fa/verificar').set('Authorization', `Bearer ${paso1.body.tokenTemporal}`).send({ codigo: codigoTotp(secreto) });
    token = r.body.token;
  }
  const auth = { Authorization: `Bearer ${token}` };
  return { ...h, auth };
}

describe('Control de acceso por rol (RBAC)', () => {
  it('sin token, las rutas protegidas devuelven 401', async () => {
    const { app } = montar();
    for (const ruta of ['/api/usuarios', '/api/roles', '/api/bitacora']) {
      expect((await request(app).get(ruta)).status).toBe(401);
    }
  });

  it('un auxiliar no puede gestionar usuarios ni ver la bitacora (403)', async () => {
    const { app, auth } = await conSesion('AUXILIAR_FARMACIA');
    expect((await request(app).get('/api/usuarios').set(auth)).status).toBe(403);
    expect((await request(app).get('/api/roles').set(auth)).status).toBe(403);
    expect((await request(app).get('/api/bitacora').set(auth)).status).toBe(403);
  });

  it('el contador ve la bitacora pero no gestiona usuarios', async () => {
    const { app, auth } = await conSesion('CONTADOR');
    expect((await request(app).get('/api/bitacora').set(auth)).status).toBe(200);
    expect((await request(app).get('/api/usuarios').set(auth)).status).toBe(403);
  });

  it('el administrador crea, edita y restablece la clave de usuarios, y todo queda en la bitacora', async () => {
    const { app, auth, registros } = await conSesion('ADMINISTRADOR');
    const nuevo = { nombre: 'Maria Lopez', email: 'MARIA@test.com', password: 'Maria#Clave2026', rolId: 3, sucursalId: 2 };

    const flojo = await request(app).post('/api/usuarios').set(auth).send({ ...nuevo, password: 'debil' });
    expect(flojo.status).toBe(400);

    const creado = await request(app).post('/api/usuarios').set(auth).send(nuevo);
    expect(creado.status).toBe(201);
    expect(creado.body.email).toBe('maria@test.com');
    expect(JSON.stringify(creado.body)).not.toMatch(/passwordHash/);
    expect((await request(app).post('/api/usuarios').set(auth).send(nuevo)).status).toBe(409);

    const edit = await request(app).put(`/api/usuarios/${creado.body.id}`).set(auth).send({ rolId: 4, estado: 'INACTIVO' });
    expect(edit.body.rol).toBe('ENCARGADO_BODEGA');
    expect(edit.body.estado).toBe('INACTIVO');

    expect((await request(app).put(`/api/usuarios/${creado.body.id}/clave`).set(auth).send({ password: 'Nueva#Clave2026' })).status).toBe(204);
    expect((await request(app).put('/api/usuarios/99').set(auth).send({ nombre: 'Nadie Mas' })).status).toBe(404);
    expect((await request(app).put(`/api/usuarios/${creado.body.id}`).set(auth).send({})).status).toBe(400);

    const acciones = registros.map((r) => r.accion);
    expect(acciones).toEqual(expect.arrayContaining(['USUARIO_CREADO', 'USUARIO_ACTUALIZADO', 'USUARIO_CLAVE_RESTABLECIDA']));
    // La bitacora nunca guarda contrasenas.
    expect(JSON.stringify(registros)).not.toMatch(/Maria#Clave2026|Nueva#Clave2026|passwordHash/);
  });

  it('el administrador no puede desactivarse ni cambiar su propio rol', async () => {
    const { app, auth } = await conSesion('ADMINISTRADOR');
    const yo = (await request(app).get('/api/auth/me').set(auth)).body;
    expect((await request(app).put(`/api/usuarios/${yo.id}`).set(auth).send({ estado: 'INACTIVO' })).status).toBe(409);
    expect((await request(app).put(`/api/usuarios/${yo.id}`).set(auth).send({ rolId: 2 })).status).toBe(409);
  });

  it('los permisos de un rol se pueden editar, salvo los del administrador', async () => {
    const { app, auth, registros } = await conSesion('ADMINISTRADOR');
    const roles = (await request(app).get('/api/roles').set(auth)).body as { id: number; nombre: string }[];
    expect(roles).toHaveLength(6);
    const aux = roles.find((r) => r.nombre === 'AUXILIAR_FARMACIA')!;
    const adm = roles.find((r) => r.nombre === 'ADMINISTRADOR')!;

    const ok = await request(app).put(`/api/roles/${aux.id}/permisos`).set(auth).send({ permisos: ['catalogo:ver', 'catalogo:ver', 'ventas:vender'] });
    expect(ok.body.permisos).toEqual(['catalogo:ver', 'ventas:vender']);
    expect(registros.some((r) => r.accion === 'ROL_PERMISOS_ACTUALIZADOS')).toBe(true);
    expect((await request(app).put(`/api/roles/${aux.id}/permisos`).set(auth).send({ permisos: ['inventado:todo'] })).status).toBe(400);
    expect((await request(app).put(`/api/roles/${adm.id}/permisos`).set(auth).send({ permisos: [] })).status).toBe(409);
  });
});
