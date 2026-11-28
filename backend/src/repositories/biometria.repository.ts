import type { PrismaClient } from '@prisma/client';

export interface CredencialBiometricaDTO {
  id: number;
  usuarioId: number;
  credentialId: string;
  publicKey: string;
  counter: number;
  dispositivo: string | null;
  creadaEn: string;
  ultimoUso: string | null;
}

export interface RegistroAccesoBiometricoDTO {
  id: number;
  usuarioId: number;
  usuarioNombre?: string;
  rolNombre?: string;
  sucursalId: number;
  sucursalNombre?: string;
  fechaHora: string;
  operacion: string;
  resultado: string;
}

export interface BiometriaRepository {
  crearCredencial(datos: { usuarioId: number; credentialId: string; publicKey: string; dispositivo?: string }): Promise<CredencialBiometricaDTO>;
  buscarCredencialPorId(credentialId: string): Promise<CredencialBiometricaDTO | null>;
  buscarCredencialPorUsuario(usuarioId: number): Promise<CredencialBiometricaDTO | null>;
  actualizarUsoCredencial(credentialId: string): Promise<void>;
  registrarAcceso(datos: { usuarioId: number; sucursalId: number; operacion: string; resultado: string }): Promise<RegistroAccesoBiometricoDTO>;
  listarAccesos(filtros?: { sucursalId?: number; resultado?: string; limite?: number }): Promise<RegistroAccesoBiometricoDTO[]>;
}

const crearRepoCredenciales = (prisma: PrismaClient) => ({
  crearCredencial: async (datos: { usuarioId: number; credentialId: string; publicKey: string; dispositivo?: string }) => {
    const reg = await prisma.credencialBiometrica.create({
      data: {
        usuarioId: datos.usuarioId,
        credentialId: datos.credentialId,
        publicKey: datos.publicKey,
        dispositivo: datos.dispositivo ?? null,
      },
    });

    return {
      id: reg.id,
      usuarioId: reg.usuarioId,
      credentialId: reg.credentialId,
      publicKey: reg.publicKey,
      counter: Number(reg.counter),
      dispositivo: reg.dispositivo,
      creadaEn: reg.creadaEn.toISOString(),
      ultimoUso: reg.ultimoUso?.toISOString() ?? null,
    };
  },

  buscarCredencialPorId: async (credentialId: string) => {
    const reg = await prisma.credencialBiometrica.findUnique({ where: { credentialId } });
    if (!reg) return null;
    return {
      id: reg.id,
      usuarioId: reg.usuarioId,
      credentialId: reg.credentialId,
      publicKey: reg.publicKey,
      counter: Number(reg.counter),
      dispositivo: reg.dispositivo,
      creadaEn: reg.creadaEn.toISOString(),
      ultimoUso: reg.ultimoUso?.toISOString() ?? null,
    };
  },

  buscarCredencialPorUsuario: async (usuarioId: number) => {
    const reg = await prisma.credencialBiometrica.findFirst({
      where: { usuarioId },
      orderBy: { creadaEn: 'desc' },
    });
    if (!reg) return null;
    return {
      id: reg.id,
      usuarioId: reg.usuarioId,
      credentialId: reg.credentialId,
      publicKey: reg.publicKey,
      counter: Number(reg.counter),
      dispositivo: reg.dispositivo,
      creadaEn: reg.creadaEn.toISOString(),
      ultimoUso: reg.ultimoUso?.toISOString() ?? null,
    };
  },

  actualizarUsoCredencial: async (credentialId: string) => {
    await prisma.credencialBiometrica.update({
      where: { credentialId },
      data: { ultimoUso: new Date(), counter: { increment: 1 } },
    });
  },
});

const crearRepoAccesos = (prisma: PrismaClient) => ({
  registrarAcceso: async (datos: { usuarioId: number; sucursalId: number; operacion: string; resultado: string }) => {
    const reg = await prisma.registroAccesoBiometrico.create({
      data: {
        usuarioId: datos.usuarioId,
        sucursalId: datos.sucursalId,
        operacion: datos.operacion,
        resultado: datos.resultado,
      },
      include: { usuario: { include: { rol: true } }, sucursal: true },
    });

    return {
      id: reg.id,
      usuarioId: reg.usuarioId,
      usuarioNombre: reg.usuario.nombre,
      rolNombre: reg.usuario.rol.nombre,
      sucursalId: reg.sucursalId,
      sucursalNombre: reg.sucursal.nombre,
      fechaHora: reg.fechaHora.toISOString(),
      operacion: reg.operacion,
      resultado: reg.resultado,
    };
  },

  listarAccesos: async (filtros?: { sucursalId?: number; resultado?: string; limite?: number }) => {
    const where: Record<string, unknown> = {};
    if (filtros?.sucursalId) where.sucursalId = filtros.sucursalId;
    if (filtros?.resultado) where.resultado = filtros.resultado;

    const items = await prisma.registroAccesoBiometrico.findMany({
      where,
      include: { usuario: { include: { rol: true } }, sucursal: true },
      orderBy: { fechaHora: 'desc' },
      take: filtros?.limite ?? 50,
    });

    return items.map((reg) => ({
      id: reg.id,
      usuarioId: reg.usuarioId,
      usuarioNombre: reg.usuario.nombre,
      rolNombre: reg.usuario.rol.nombre,
      sucursalId: reg.sucursalId,
      sucursalNombre: reg.sucursal.nombre,
      fechaHora: reg.fechaHora.toISOString(),
      operacion: reg.operacion,
      resultado: reg.resultado,
    }));
  },
});

export const crearBiometriaRepository = (prisma: PrismaClient): BiometriaRepository => ({
  ...crearRepoCredenciales(prisma),
  ...crearRepoAccesos(prisma),
});
