/**
 * Reglas puras para autenticacion biometrica y control de acceso a bodega de psicotropicos (CU-06, CP-07, RF-19).
 */

export const ROLES_ACCESO_BODEGA_CONTROLADOS = ['ADMINISTRADOR', 'ENCARGADO_BODEGA'] as const;

export type ResultadoAutenticacion = 'AUTORIZADO' | 'DENEGADO';

export interface DecisionAccesoBiometrico {
  resultado: ResultadoAutenticacion;
  autorizado: boolean;
  motivo?: string;
}

/**
 * Evalua si un usuario con determinado rol tiene autorizacion para ingresar
 * a la bodega de medicamentos psicotropicos y controlados (CP-07 y CP-08).
 */
export const evaluarAccesoBodegaControlados = (
  rolNombre: string,
  credencialValida: boolean,
): DecisionAccesoBiometrico => {
  if (!credencialValida) {
    return {
      resultado: 'DENEGADO',
      autorizado: false,
      motivo: 'Credencial biometrica no reconocida o invalida',
    };
  }

  const rolPermitido = (ROLES_ACCESO_BODEGA_CONTROLADOS as readonly string[]).includes(rolNombre);
  if (!rolPermitido) {
    return {
      resultado: 'DENEGADO',
      autorizado: false,
      motivo: `El rol "${rolNombre}" no cuenta con autorizacion de acceso a bodega de medicamentos controlados`,
    };
  }

  return {
    resultado: 'AUTORIZADO',
    autorizado: true,
  };
};

/**
 * Valida un desafio criptografico WebAuthn recibido contra el desafio emitido.
 */
export const validarDesafioWebAuthn = (desafioEmitido: string, desafioRecibido: string): boolean => {
  if (!desafioEmitido || !desafioRecibido) return false;
  return desafioEmitido.trim().toLowerCase() === desafioRecibido.trim().toLowerCase();
};
