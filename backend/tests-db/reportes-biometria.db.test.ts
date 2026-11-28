import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/database/prisma.js';
import { crearBitacoraRepository } from '../src/repositories/bitacora.repository.js';
import { BitacoraService } from '../src/services/bitacora.service.js';
import { crearServiciosNegocio } from './servicios-negocio.js';

const bitacora = new BitacoraService(crearBitacoraRepository(prisma));
const s = crearServiciosNegocio(bitacora);

let sucursalId = 0;
let adminUsuarioId = 0;
let auxiliarUsuarioId = 0;

beforeAll(async () => {
  sucursalId = (await prisma.sucursal.findFirstOrThrow({ orderBy: { id: 'asc' } })).id;
  const admin = await prisma.usuario.findFirstOrThrow({
    where: { rol: { nombre: 'ADMINISTRADOR' } },
  });
  adminUsuarioId = admin.id;

  const auxiliar = await prisma.usuario.findFirst({
    where: { rol: { nombre: 'AUXILIAR_FARMACIA' } },
  });
  if (auxiliar) {
    auxiliarUsuarioId = auxiliar.id;
  } else {
    const rolAux = await prisma.rol.findUniqueOrThrow({ where: { nombre: 'AUXILIAR_FARMACIA' } });
    const nuevo = await prisma.usuario.create({
      data: {
        rolId: rolAux.id,
        sucursalId,
        nombre: 'Auxiliar Test DB',
        email: `auxiliar_${Date.now()}@test.com`,
        passwordHash: '$2a$12$dummyhashforauxiliartestdb123456789012345678901234567890',
      },
    });
    auxiliarUsuarioId = nuevo.id;
  }
});

afterAll(() => prisma.$disconnect());

describe('A7 - Reportes, Biometria y Respaldos contra PostgreSQL real (sigfar_test)', () => {
  it('CP-07: el acceso biometrico a bodega de controlados es AUTORIZADO para ADMINISTRADOR y queda persistido', async () => {
    const res = await s.biometria.verificarAccesoBodega({
      usuarioId: adminUsuarioId,
      sucursalId,
      rolNombre: 'ADMINISTRADOR',
      lectorSimulado: true,
    });

    expect(res.autorizado).toBe(true);
    expect(res.resultado).toBe('AUTORIZADO');

    // Comprobar persistencia real en PostgreSQL
    const enBase = await prisma.registroAccesoBiometrico.findUnique({
      where: { id: res.registro.id },
    });
    expect(enBase).not.toBeNull();
    expect(enBase?.resultado).toBe('AUTORIZADO');
    expect(enBase?.operacion).toBe('ACCESO_BODEGA_CONTROLADOS');
  });

  it('el acceso biometrico a controlados es DENEGADO para AUXILIAR_FARMACIA y queda registrado en la base', async () => {
    const res = await s.biometria.verificarAccesoBodega({
      usuarioId: auxiliarUsuarioId,
      sucursalId,
      rolNombre: 'AUXILIAR_FARMACIA',
      lectorSimulado: true,
    });

    expect(res.autorizado).toBe(false);
    expect(res.resultado).toBe('DENEGADO');
    expect(res.motivo).toContain('no cuenta con autorizacion');

    const enBase = await prisma.registroAccesoBiometrico.findUnique({
      where: { id: res.registro.id },
    });
    expect(enBase?.resultado).toBe('DENEGADO');
  });

  it('PostgreSQL CHECK constraint rechaza resultados invalidos en REGISTRO_ACCESO_BIOMETRICO', async () => {
    await expect(
      prisma.$executeRawUnsafe(`
        INSERT INTO "REGISTRO_ACCESO_BIOMETRICO" (id_usuario, id_sucursal, fecha_hora_evento, tipo_operacion, resultado_autenticacion)
        VALUES (${adminUsuarioId}, ${sucursalId}, NOW(), 'ACCESO', 'INVENTADO')
      `),
    ).rejects.toThrow();
  });

  it('PostgreSQL CHECK constraint valida los canales admitidos en NOTIFICACION (EMAIL, SMS, PUSH)', async () => {
    // Canal valido
    const notif = await s.notificacion.enviar({
      canal: 'SMS',
      destino: '+59170099999',
      asunto: 'Alerta Test DB',
      mensaje: 'Mensaje de prueba para la base real',
      sucursalId,
    });
    expect(notif.estado).toBe('SIMULADO');

    // Canal invalido a nivel de SQL directo es rechazado por el constraint
    await expect(
      prisma.$executeRawUnsafe(`
        INSERT INTO "NOTIFICACION" (canal, destino, asunto, mensaje, estado)
        VALUES ('WHATSAPP_INVALIDO', '+59170099999', 'Test', 'Msg', 'ENVIADO')
      `),
    ).rejects.toThrow();
  });

  it('RNF-05: genera un respaldo con retencion de 30 dias y checksum persistido en PostgreSQL', async () => {
    const backup = await s.respaldo.generarRespaldo({
      creadoPor: adminUsuarioId,
      tipo: 'COMPLETO',
    });

    expect(backup.estado).toBe('EXITOSO');
    expect(backup.checksum).toHaveLength(64);
    expect(backup.expiraEn).not.toBeNull();

    const enBase = await prisma.respaldo.findUnique({ where: { id: backup.id } });
    expect(enBase).not.toBeNull();
    expect(enBase?.estado).toBe('EXITOSO');
  });

  it('obtiene reportes consolidados e indicadores financieros directamente desde PostgreSQL real', async () => {
    const indicadores = await s.reportes.obtenerIndicadores(sucursalId);
    expect(indicadores).toHaveProperty('ventasMes');
    expect(indicadores).toHaveProperty('margenBrutoPorcentaje');
    expect(indicadores).toHaveProperty('valorInventario');

    const rotacion = await s.reportes.reporteRotacion({ sucursalId });
    expect(Array.isArray(rotacion)).toBe(true);
  });
});
