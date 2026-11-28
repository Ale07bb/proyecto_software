import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import type { UsuarioDTO, UsuarioRepository, UsuarioSeguro } from '../repositories/usuario.repository.js';
import type { BitacoraService } from './bitacora.service.js';
import type { TokenService } from './token.service.js';
import { LockedError, UnauthorizedError, ConflictError } from '../shared/errors.js';
import { ROLES_CON_2FA } from '../shared/permisos.js';
import { generarSecreto, urlOtpauth, verificarTotp } from '../shared/totp.js';

export const MAX_INTENTOS = 3;
export const MINUTOS_BLOQUEO = 1;

export type ResultadoLogin =
  | { estado: 'OK'; token: string; usuario: UsuarioDTO }
  | { estado: 'REQUIERE_2FA'; tokenTemporal: string }
  | { estado: 'REQUIERE_ENROLAR_2FA'; tokenTemporal: string };

// Hash de relleno: se compara aunque el correo no exista para que la respuesta tarde lo mismo (evita enumerar usuarios).
const HASH_FALSO = bcrypt.hashSync('relleno-para-igualar-tiempos', 12);

/** Solo los campos que pueden salir por la API (sin hash, intentos ni secreto TOTP). */
const aPublico = (u: UsuarioSeguro): UsuarioDTO => ({
  id: u.id, nombre: u.nombre, email: u.email, estado: u.estado, sucursalId: u.sucursalId,
  sucursalNombre: u.sucursalNombre, rolId: u.rolId, rol: u.rol, permisos: u.permisos, totpActivo: u.totpActivo,
});

export class AuthService {
  constructor(
    private readonly usuarios: UsuarioRepository,
    private readonly tokens: TokenService,
    private readonly bitacora: BitacoraService,
    private readonly ahora: () => Date = () => new Date(),
  ) {}

  async login(email: string, password: string, ip: string | null): Promise<ResultadoLogin> {
    const usuario = await this.usuarios.buscarPorEmail(email.toLowerCase());
    if (!usuario) {
      await bcrypt.compare(password, HASH_FALSO);
      await this.bitacora.registrar({ ip, accion: 'LOGIN_FALLIDO', entidad: 'USUARIO', detalle: { email }, resultado: 'ERROR' });
      throw UnauthorizedError();
    }
    this.exigirNoBloqueado(usuario);

    const correcta = await bcrypt.compare(password, usuario.passwordHash);
    if (!correcta || usuario.estado !== 'ACTIVO') {
      await this.registrarFallo(usuario, ip, 'LOGIN_FALLIDO');
      throw UnauthorizedError();
    }

    if (usuario.totpActivo) {
      await this.bitacora.registrar({ usuarioId: usuario.id, ip, accion: 'LOGIN_PASO1', entidad: 'USUARIO', entidadId: usuario.id });
      return { estado: 'REQUIERE_2FA', tokenTemporal: this.tokens.emitir(usuario.id, 'verificar') };
    }
    if (ROLES_CON_2FA.includes(usuario.rol)) {
      await this.bitacora.registrar({ usuarioId: usuario.id, ip, accion: 'LOGIN_PASO1', entidad: 'USUARIO', entidadId: usuario.id, detalle: { requiereEnrolar2fa: true } });
      return { estado: 'REQUIERE_ENROLAR_2FA', tokenTemporal: this.tokens.emitir(usuario.id, 'enrolar') };
    }
    return this.abrirSesion(usuario, ip);
  }

  async verificar2fa(usuarioId: number, codigo: string, ip: string | null): Promise<ResultadoLogin> {
    const usuario = await this.cargarActivo(usuarioId);
    this.exigirNoBloqueado(usuario);
    if (!usuario.totpActivo || !usuario.totpSecreto || !verificarTotp(usuario.totpSecreto, codigo, this.ahora().getTime())) {
      // Un codigo incorrecto cuenta como intento fallido: evita adivinar el codigo de 6 digitos.
      await this.registrarFallo(usuario, ip, 'LOGIN_2FA_FALLIDO');
      throw UnauthorizedError('Codigo de verificacion incorrecto');
    }
    return this.abrirSesion(usuario, ip);
  }

  /** Genera el secreto y el QR; queda pendiente hasta que el usuario confirme con un codigo valido. */
  async iniciarActivacion2fa(usuarioId: number): Promise<{ secreto: string; otpauthUrl: string; qr: string }> {
    const usuario = await this.cargarActivo(usuarioId);
    if (usuario.totpActivo) throw ConflictError('La doble autenticacion ya esta activa');
    const secreto = generarSecreto();
    await this.usuarios.guardarTotp(usuario.id, secreto, false);
    const otpauthUrl = urlOtpauth(secreto, usuario.email);
    return { secreto, otpauthUrl, qr: await QRCode.toDataURL(otpauthUrl) };
  }

  async confirmar2fa(usuarioId: number, codigo: string, esEnrolamiento: boolean, ip: string | null): Promise<ResultadoLogin | { estado: 'ACTIVADO' }> {
    const usuario = await this.cargarActivo(usuarioId);
    if (!usuario.totpSecreto || !verificarTotp(usuario.totpSecreto, codigo, this.ahora().getTime())) {
      throw UnauthorizedError('Codigo de verificacion incorrecto');
    }
    await this.usuarios.guardarTotp(usuario.id, usuario.totpSecreto, true);
    await this.bitacora.registrar({ usuarioId: usuario.id, ip, accion: '2FA_ACTIVADO', entidad: 'USUARIO', entidadId: usuario.id });
    if (esEnrolamiento) return this.abrirSesion({ ...usuario, totpActivo: true }, ip);
    return { estado: 'ACTIVADO' };
  }

  /** Datos de sesion para cada peticion: confirma que el usuario sigue activo y trae sus permisos vigentes. */
  async obtenerSesion(usuarioId: number): Promise<UsuarioDTO> {
    return aPublico(await this.cargarActivo(usuarioId));
  }

  private async cargarActivo(id: number): Promise<UsuarioSeguro> {
    const usuario = await this.usuarios.buscarPorId(id);
    if (!usuario || usuario.estado !== 'ACTIVO') throw UnauthorizedError('Sesion invalida o vencida');
    return usuario;
  }

  private exigirNoBloqueado(usuario: UsuarioSeguro): void {
    if (usuario.bloqueadoHasta && usuario.bloqueadoHasta > this.ahora()) throw LockedError(usuario.bloqueadoHasta);
  }

  private async abrirSesion(usuario: UsuarioSeguro, ip: string | null): Promise<ResultadoLogin> {
    await this.usuarios.registrarExito(usuario.id);
    await this.bitacora.registrar({ usuarioId: usuario.id, ip, accion: 'LOGIN_OK', entidad: 'USUARIO', entidadId: usuario.id });
    return { estado: 'OK', token: this.tokens.emitir(usuario.id, 'acceso'), usuario: aPublico(usuario) };
  }

  private async registrarFallo(usuario: UsuarioSeguro, ip: string | null, accion: string): Promise<void> {
    const ahora = this.ahora();
    // Si un bloqueo anterior ya vencio, el conteo empieza de cero.
    const previos = usuario.bloqueadoHasta && usuario.bloqueadoHasta <= ahora ? 0 : usuario.intentosFallidos;
    const intentos = previos + 1;
    const bloquear = intentos >= MAX_INTENTOS;
    const hasta = bloquear ? new Date(ahora.getTime() + MINUTOS_BLOQUEO * 60_000) : null;
    await this.usuarios.registrarFallo(usuario.id, intentos, hasta);
    await this.bitacora.registrar({ usuarioId: usuario.id, ip, accion, entidad: 'USUARIO', entidadId: usuario.id, detalle: { intentos }, resultado: 'ERROR' });
    if (bloquear) {
      await this.bitacora.registrar({ usuarioId: usuario.id, ip, accion: 'CUENTA_BLOQUEADA', entidad: 'USUARIO', entidadId: usuario.id, detalle: { hasta: hasta?.toISOString() }, resultado: 'ERROR' });
    }
  }
}
