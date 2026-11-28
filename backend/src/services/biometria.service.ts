import crypto from 'node:crypto';
import type { Logger } from 'pino';
import { ConflictError, ValidationError } from '../shared/errors.js';
import {
  evaluarAccesoBodegaControlados,
  validarDesafioWebAuthn,
  type ResultadoAutenticacion,
} from './biometria.reglas.js';
import type {
  BiometriaRepository,
  CredencialBiometricaDTO,
  RegistroAccesoBiometricoDTO,
} from '../repositories/biometria.repository.js';
import type { BitacoraService } from './bitacora.service.js';

export interface BiometriaServiceDeps {
  biometria: BiometriaRepository;
  bitacora?: BitacoraService;
  log?: Logger;
}

export class BiometriaService {
  private readonly desafiosActivos = new Map<string, { desafio: string; expira: number }>();

  constructor(private readonly deps: BiometriaServiceDeps) {}

  generarDesafio(usuarioId: number): { desafio: string; expiraEn: number } {
    const desafio = crypto.randomBytes(32).toString('hex');
    const expira = Date.now() + 5 * 60 * 1000; // 5 minutos
    this.desafiosActivos.set(String(usuarioId), { desafio, expira });
    return { desafio, expiraEn: expira };
  }

  async registrarCredencial(params: {
    usuarioId: number;
    credentialId: string;
    publicKey: string;
    dispositivo?: string;
  }): Promise<CredencialBiometricaDTO> {
    if (!params.credentialId || !params.publicKey) {
      throw ValidationError('Se requieren credentialId y publicKey para el registro WebAuthn');
    }

    const existente = await this.deps.biometria.buscarCredencialPorId(params.credentialId);
    if (existente) throw ConflictError('La credencial biométrica ya se encuentra registrada');

    const creada = await this.deps.biometria.crearCredencial(params);
    this.deps.log?.info({ usuarioId: params.usuarioId, credentialId: params.credentialId }, 'Credencial biométrica registrada');
    return creada;
  }

  async verificarAccesoBodega(params: {
    usuarioId: number;
    sucursalId: number;
    rolNombre: string;
    credentialId?: string;
    desafio?: string;
    lectorSimulado?: boolean;
    ip?: string | null;
  }): Promise<{ resultado: ResultadoAutenticacion; autorizado: boolean; motivo?: string; registro: RegistroAccesoBiometricoDTO }> {
    const esValido = await this.validarCredencialOFirma(params);
    const decision = evaluarAccesoBodegaControlados(params.rolNombre, esValido);

    const reg = await this.deps.biometria.registrarAcceso({
      usuarioId: params.usuarioId,
      sucursalId: params.sucursalId,
      operacion: 'ACCESO_BODEGA_CONTROLADOS',
      resultado: decision.resultado,
    });

    if (this.deps.bitacora) {
      await this.deps.bitacora.registrar({
        usuarioId: params.usuarioId,
        ip: params.ip ?? null,
        accion: decision.autorizado ? 'BIOMETRIA_ACCESO_AUTORIZADO' : 'BIOMETRIA_ACCESO_DENEGADO',
        entidad: 'REGISTRO_ACCESO_BIOMETRICO',
        entidadId: String(reg.id),
        detalle: { operacion: 'ACCESO_BODEGA_CONTROLADOS', rol: params.rolNombre, motivo: decision.motivo },
        resultado: decision.resultado === 'AUTORIZADO' ? 'OK' : 'ERROR',
      });
    }

    return { resultado: decision.resultado, autorizado: decision.autorizado, motivo: decision.motivo, registro: reg };
  }

  private async validarCredencialOFirma(params: {
    usuarioId: number;
    credentialId?: string;
    desafio?: string;
    lectorSimulado?: boolean;
  }): Promise<boolean> {
    if (params.lectorSimulado) return true;

    if (params.desafio) {
      const stored = this.desafiosActivos.get(String(params.usuarioId));
      if (!stored || Date.now() > stored.expira) return false;
      if (!validarDesafioWebAuthn(stored.desafio, params.desafio)) return false;
      this.desafiosActivos.delete(String(params.usuarioId));
    }

    if (params.credentialId) {
      const cred = await this.deps.biometria.buscarCredencialPorId(params.credentialId);
      if (!cred || cred.usuarioId !== params.usuarioId) return false;
      await this.deps.biometria.actualizarUsoCredencial(params.credentialId);
      return true;
    }

    // Si el usuario tiene alguna credencial registrada se considera valida
    const credUsuario = await this.deps.biometria.buscarCredencialPorUsuario(params.usuarioId);
    return Boolean(credUsuario);
  }

  async listarAccesos(filtros?: { sucursalId?: number; resultado?: string; limite?: number }): Promise<RegistroAccesoBiometricoDTO[]> {
    return this.deps.biometria.listarAccesos(filtros);
  }
}
