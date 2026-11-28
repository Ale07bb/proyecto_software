/**
 * Reglas puras para el subsistema de notificaciones multicanal (RF-05, W04 4.1).
 */

export type CanalNotificacion = 'EMAIL' | 'SMS' | 'PUSH';

export interface MensajeNotificacion {
  canal: CanalNotificacion;
  destino: string;
  asunto: string;
  mensaje: string;
}

export const CANALES_VALIDOS: readonly CanalNotificacion[] = ['EMAIL', 'SMS', 'PUSH'];

/** Valida si el canal proporcionado esta soportado */
export const esCanalValido = (canal: string): canal is CanalNotificacion =>
  CANALES_VALIDOS.includes(canal as CanalNotificacion);

/** Valida el formato del destinatario segun el canal */
export const validarDestino = (canal: CanalNotificacion, destino: string): boolean => {
  const limpio = destino.trim();
  if (!limpio) return false;

  if (canal === 'EMAIL') {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpio);
  }
  if (canal === 'SMS') {
    return /^\+?[0-9]{7,15}$/.test(limpio.replace(/[\s-]/g, ''));
  }
  // PUSH token de dispositivo
  return limpio.length >= 8;
};

/** Formatea una alerta de inventario a plantilla de notificacion */
export const formatearAlertaVencimiento = (
  medicamento: string,
  lote: string,
  diasRestantes: number,
  canal: CanalNotificacion,
): { asunto: string; mensaje: string } => {
  const asunto = `ALERTA VENCIMIENTO: ${medicamento} (Lote ${lote})`;
  if (canal === 'SMS') {
    return {
      asunto,
      mensaje: `SIGFAR: Medicamento ${medicamento} lote ${lote} vence en ${diasRestantes} dias. Proceda a retiro.`,
    };
  }
  return {
    asunto,
    mensaje: `Estimado regente farmacéutico:\n\nEl lote ${lote} del medicamento "${medicamento}" cuenta con ${diasRestantes} días de vida útil restante.\nConforme a normativa AGEMED/SEDES y procedimiento FEFO de FARMACORP, verifique el retiro oportuno.`,
  };
};
