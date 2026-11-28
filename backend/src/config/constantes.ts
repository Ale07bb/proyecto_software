/** Umbrales de observabilidad: un solo lugar para ajustarlos. */
export const UMBRAL_PETICION_LENTA_MS = 1000;
export const UMBRAL_CONSULTA_LENTA_MS = 300;
/** Rutas que no se registran en cada llamada (ruido de monitoreo). */
export const RUTAS_SIN_LOG = ['/api/health', '/api/health/ready'];
/** Cabecera con la que el cliente y el servidor se pasan el identificador de la peticion. */
export const CABECERA_ID_PETICION = 'x-request-id';

/** Zona horaria del negocio: "hoy" para vencimientos se calcula en hora de Bolivia, no en UTC. */
export const ZONA_HORARIA = 'America/La_Paz';
/** Regla de recepcion (AGENTS.md, RF-03): no se aceptan lotes con menos de 6 meses de vida util. */
export const MESES_MINIMOS_VIDA_UTIL = 6;
/** Semaforo de vencimiento (RF-05): rojo < 30 dias, amarillo 30 a 90, verde > 90. */
export const DIAS_SEMAFORO_ROJO = 30;
export const DIAS_SEMAFORO_AMARILLO = 90;
/** El generador de alertas es idempotente, asi que corre cada hora y el vencimiento diario nunca espera mas que eso. */
export const INTERVALO_ALERTAS_MS = 60 * 60 * 1000;
/** Reposicion (W04 3): se sugiere pedir hasta llegar a 2 veces el punto de reorden. */
export const FACTOR_REPOSICION = 2;
/** El NIT boliviano se guarda solo con digitos (7 a 13). */
export const PATRON_NIT = /^[0-9]{7,13}$/;
/** Impuestos bolivianos sobre el precio de venta (el precio ya los incluye): IVA 13 % (debito fiscal) e IT 3 %. */
export const TASA_IVA = 0.13;
export const TASA_IT = 0.03;
