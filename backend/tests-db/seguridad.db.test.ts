import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/database/prisma.js';
import { crearBitacoraRepository } from '../src/repositories/bitacora.repository.js';
import { crearRolRepository } from '../src/repositories/rol.repository.js';
import { crearSucursalRepository } from '../src/repositories/sucursal.repository.js';
import { crearUsuarioRepository } from '../src/repositories/usuario.repository.js';
import { AuthService } from '../src/services/auth.service.js';
import { BitacoraService } from '../src/services/bitacora.service.js';
import { RolService } from '../src/services/rol.service.js';
import { SucursalService } from '../src/services/sucursal.service.js';
import { TokenService } from '../src/services/token.service.js';
import { UsuarioService } from '../src/services/usuario.service.js';
import { SaludService } from '../src/services/salud.service.js';
import { LogClienteService } from '../src/services/logCliente.service.js';
import { crearSaludRepository } from '../src/repositories/salud.repository.js';
import { loggerDe } from '../src/config/logger.js';
import { crearServiciosNegocio } from './servicios-negocio.js';
import { codigoTotp } from '../src/shared/totp.js';

const sucursales = crearSucursalRepository(prisma);
const usuarios = crearUsuarioRepository(prisma);
const roles = crearRolRepository(prisma);
const tokens = new TokenService(env.JWT_SECRET, '1h');
const bitacora = new BitacoraService(crearBitacoraRepository(prisma));
const servicios = crearServiciosNegocio(bitacora);
const app = crearApp({
  tokens, bitacora,
  sucursal: new SucursalService(sucursales),
  auth: new AuthService(usuarios, tokens, bitacora),
  usuario: new UsuarioService(usuarios, roles, sucursales, bitacora),
  rol: new RolService(roles, bitacora),
  salud: new SaludService(crearSaludRepository(prisma)),
  logCliente: new LogClienteService(loggerDe('cliente')),
  ...servicios,
});

const CLAVE = process.env.SEED_ADMIN_PASSWORD!;
const sufijo = Date.now();

afterAll(() => prisma.$disconnect());

describe('Seguridad contra PostgreSQL real', () => {
  it('la bitacora es inmutable: UPDATE, DELETE y TRUNCATE son rechazados por la base', async () => {
    await prisma.bitacoraAuditoria.create({ data: { accion: 'PRUEBA_INMUTABLE', entidad: 'TEST' } });
    await expect(prisma.$executeRawUnsafe(`UPDATE "BITACORA_AUDITORIA" SET accion = 'X'`)).rejects.toThrow(/inmutable/);
    await expect(prisma.$executeRawUnsafe(`DELETE FROM "BITACORA_AUDITORIA"`)).rejects.toThrow(/inmutable/);
    await expect(prisma.$executeRawUnsafe(`TRUNCATE "BITACORA_AUDITORIA"`)).rejects.toThrow(/inmutable/);
    expect(await prisma.bitacoraAuditoria.count({ where: { accion: 'PRUEBA_INMUTABLE' } })).toBeGreaterThan(0);
  });

  it('el auxiliar entra sin 2FA, no gestiona usuarios y el login queda en la bitacora', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: 'auxiliar.farmacia@codenexus.test', password: CLAVE });
    expect(login.body.estado).toBe('OK');
    const auth = { Authorization: `Bearer ${login.body.token}` };
    expect((await request(app).get('/api/usuarios').set(auth)).status).toBe(403);
    expect((await request(app).get('/api/sucursales').set(auth)).body).toHaveLength(6);
    const registros = await prisma.bitacoraAuditoria.count({ where: { accion: 'LOGIN_OK', usuario: { email: 'auxiliar.farmacia@codenexus.test' } } });
    expect(registros).toBeGreaterThan(0);
  });

  it('el administrador activa 2FA, crea un usuario, lo bloquea y consulta la bitacora', async () => {
    // Enrolamiento obligatorio del administrador (solo la primera vez que se ejecuta la prueba).
    const paso1 = await request(app).post('/api/auth/login').send({ email: 'administrador@codenexus.test', password: CLAVE });
    let token: string;
    if (paso1.body.estado === 'REQUIERE_ENROLAR_2FA') {
      const t = { Authorization: `Bearer ${paso1.body.tokenTemporal}` };
      const act = await request(app).post('/api/auth/2fa/activar').set(t);
      const conf = await request(app).post('/api/auth/2fa/confirmar').set(t).send({ codigo: codigoTotp(act.body.secreto) });
      token = conf.body.token;
    } else {
      // Ya tiene 2FA: se lee el secreto directo de la base de pruebas.
      const u = await prisma.usuario.findUniqueOrThrow({ where: { email: 'administrador@codenexus.test' } });
      const v = await request(app).post('/api/auth/2fa/verificar').set('Authorization', `Bearer ${paso1.body.tokenTemporal}`).send({ codigo: codigoTotp(u.totpSecreto!) });
      token = v.body.token;
    }
    expect(token).toBeTruthy();
    const auth = { Authorization: `Bearer ${token}` };

    const email = `prueba.${sufijo}@codenexus.test`;
    const creado = await request(app).post('/api/usuarios').set(auth).send({ nombre: 'Usuario de Prueba', email, password: 'Prueba#Clave2026', rolId: 3, sucursalId: 1 });
    expect(creado.status).toBe(201);

    // Tres claves incorrectas bloquean la cuenta en la base.
    for (let i = 0; i < 3; i++) await request(app).post('/api/auth/login').send({ email, password: 'Incorrecta#1234' });
    const bloqueada = await request(app).post('/api/auth/login').send({ email, password: 'Prueba#Clave2026' });
    expect(bloqueada.status).toBe(423);
    const enBd = await prisma.usuario.findUniqueOrThrow({ where: { email } });
    expect(enBd.bloqueadoHasta).not.toBeNull();
    expect(enBd.passwordHash).toMatch(/^\$2[aby]\$12\$/); // BCrypt, costo 12

    // El administrador desbloquea restableciendo la clave.
    expect((await request(app).put(`/api/usuarios/${creado.body.id}/clave`).set(auth).send({ password: 'Otra#Clave2026x' })).status).toBe(204);
    expect((await request(app).post('/api/auth/login').send({ email, password: 'Otra#Clave2026x' })).body.estado).toBe('OK');

    const bit = await request(app).get('/api/bitacora').query({ accion: 'USUARIO_CREADO', tamano: 5 }).set(auth);
    expect(bit.status).toBe(200);
    expect(bit.body.registros[0]).toMatchObject({ accion: 'USUARIO_CREADO', entidad: 'USUARIO', usuarioNombre: expect.any(String) });
    expect(bit.body.registros[0].ip).toBeTruthy();
    expect(JSON.stringify(bit.body)).not.toMatch(/Prueba#Clave2026|passwordHash/);
  });
});
