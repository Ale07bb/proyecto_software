/**
 * Reglas puras para la politica de copias de seguridad (respaldos) y retencion (RNF-05).
 */

export const DIAS_RETENCION_POR_DEFECTO = 30;

/**
 * Calcula la fecha de expiracion de un respaldo sumando los dias de retencion reglamentarios (30 dias).
 */
export const calcularFechaExpiracion = (fechaCreacion: Date, diasRetencion: number = DIAS_RETENCION_POR_DEFECTO): Date => {
  const expira = new Date(fechaCreacion.getTime());
  expira.setDate(expira.getDate() + diasRetencion);
  return expira;
};

/**
 * Determina si un respaldo ha superado la politica de retencion de 30 dias.
 */
export const esRespaldoExpirado = (fechaCreacion: Date, ahora: Date = new Date(), diasRetencion: number = DIAS_RETENCION_POR_DEFECTO): boolean => {
  const limite = new Date(fechaCreacion.getTime());
  limite.setDate(limite.getDate() + diasRetencion);
  return ahora.getTime() > limite.getTime();
};

/**
 * Genera el nombre estandarizado de archivo de respaldo para auditoria.
 * Formato: sigfar_backup_<tipo>_<AAAA-MM-DD_HHmmss>.sql
 */
export const generarNombreArchivoRespaldo = (tipo: 'COMPLETO' | 'DIFERENCIAL', fecha: Date = new Date()): string => {
  const iso = fecha.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return `sigfar_backup_${tipo.toLowerCase()}_${iso}.sql`;
};

/**
 * Valida que un checksum SHA-256 cumpla el formato de 64 caracteres hexadecimales.
 */
export const esChecksumSha256Valido = (checksum: string): boolean => /^[a-f0-9]{64}$/i.test(checksum.trim());
