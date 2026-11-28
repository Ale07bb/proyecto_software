/** Error de aplicacion con codigo HTTP y codigo funcional estable (para el frontend y las pruebas). */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly codigo: string,
    mensaje: string,
    public readonly detalle?: unknown,
  ) {
    super(mensaje);
    this.name = 'AppError';
  }
}

export const NotFoundError = (recurso: string) => new AppError(404, 'NO_ENCONTRADO', `${recurso} no encontrado`);
export const ValidationError = (detalle: unknown) => {
  let mensaje = 'Datos invalidos';
  if (typeof detalle === 'string') {
    mensaje = detalle;
  } else if (detalle && typeof detalle === 'object') {
    const entradas = Object.entries(detalle as Record<string, unknown>).filter(([, v]) => typeof v === 'string');
    if (entradas.length > 0) {
      mensaje = `Validación fallida: ${entradas.map(([k, v]) => `${k} (${String(v)})`).join(', ')}`;
    }
  }
  return new AppError(400, 'VALIDACION', mensaje, detalle);
};
export const UnauthorizedError = (mensaje = 'Credenciales invalidas') => new AppError(401, 'NO_AUTENTICADO', mensaje);
export const ForbiddenError = (mensaje = 'No tiene permiso para esta accion') => new AppError(403, 'SIN_PERMISO', mensaje);
export const ConflictError = (mensaje: string) => new AppError(409, 'CONFLICTO', mensaje);
export const UnprocessableEntityError = (mensaje: string, detalle?: unknown) =>
  new AppError(422, 'ENTIDAD_NO_PROCESABLE', mensaje, detalle);
export const LockedError = (hasta: Date) =>
  new AppError(423, 'CUENTA_BLOQUEADA', 'Cuenta bloqueada temporalmente por intentos fallidos', { bloqueadoHasta: hasta.toISOString() });
