/** Logica pura de la consulta de logs (sin leer disco): por eso se puede probar. */

export interface LineaLog {
  level: number;
  time?: string;
  msg?: string;
  modulo?: string;
  usuarioId?: number;
  duracionMs?: number;
  lenta?: boolean;
  req?: { id?: string; method?: string; url?: string };
  res?: { statusCode?: number };
  err?: { type?: string; message?: string; stack?: string };
  [clave: string]: unknown;
}

export const NIVELES: Record<string, number> = { trace: 10, debug: 20, info: 30, warn: 40, error: 50, fatal: 60 };
const NOMBRE_NIVEL: Record<number, string> = { 10: 'TRACE', 20: 'DEBUG', 30: 'INFO', 40: 'WARN', 50: 'ERROR', 60: 'FATAL' };

export interface Filtros {
  nivelMinimo?: number;
  id?: string;
  modulo?: string;
  usuarioId?: number;
  texto?: string;
  desde?: Date;
  soloLentas?: boolean;
}

export const parsearLinea = (texto: string): LineaLog | null => {
  const t = texto.trim();
  if (!t.startsWith('{')) return null;
  try {
    const l = JSON.parse(t) as LineaLog;
    return typeof l.level === 'number' ? l : null;
  } catch {
    return null; // linea cortada o ajena al formato: se ignora
  }
};

/** "30m", "2h", "1d" o una fecha ISO -> Date. */
export const parsearDesde = (valor: string, ahora: Date = new Date()): Date => {
  const m = /^(\d+)([smhd])$/.exec(valor);
  if (m) {
    const unidad = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[m[2] as 's' | 'm' | 'h' | 'd'];
    return new Date(ahora.getTime() - Number(m[1]) * unidad);
  }
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) throw new Error(`Valor de --desde invalido: "${valor}" (use 30m, 2h, 1d o una fecha ISO)`);
  return fecha;
};

type Regla = (l: LineaLog, f: Filtros) => boolean;

/** Cada regla solo se aplica si su filtro fue indicado; una linea debe cumplirlas todas. */
const REGLAS: Regla[] = [
  (l, f) => f.nivelMinimo === undefined || l.level >= f.nivelMinimo,
  // Acepta el codigo completo o su inicio (la pantalla de error muestra solo 8 caracteres).
  (l, f) => !f.id || [l.req?.id, l.idPeticion].some((x) => typeof x === 'string' && x.startsWith(f.id as string)),
  (l, f) => !f.modulo || l.modulo === f.modulo,
  (l, f) => f.usuarioId === undefined || l.usuarioId === f.usuarioId,
  (l, f) => !f.soloLentas || l.lenta === true || l.msg === 'Consulta lenta',
  (l, f) => !f.desde || (l.time !== undefined && new Date(l.time) >= f.desde),
  (l, f) => !f.texto || JSON.stringify(l).toLowerCase().includes(f.texto.toLowerCase()),
];

export const coincide = (l: LineaLog, f: Filtros): boolean => REGLAS.every((regla) => regla(l, f));

const COLOR: Record<number, string> = { 10: '90', 20: '90', 30: '32', 40: '33', 50: '31', 60: '41;97' };
const pintar = (texto: string, codigo: string, color: boolean) => (color ? `\x1b[${codigo}m${texto}\x1b[0m` : texto);

const CAMPOS_PROPIOS = ['level', 'time', 'msg', 'modulo', 'req', 'res', 'err', 'servicio', 'entorno'];

const formatearHora = (iso?: string): string => (iso ? new Date(iso).toLocaleTimeString('es-BO', { hour12: false }) : '--:--:--');

const datosExtra = (l: LineaLog): string => {
  const extra = Object.fromEntries(Object.entries(l).filter(([clave]) => !CAMPOS_PROPIOS.includes(clave)));
  return Object.keys(extra).length ? ` ${JSON.stringify(extra)}` : '';
};

const detalleError = (err: LineaLog['err']): string => {
  if (err?.stack) return `\n${err.stack.split('\n').map((x) => `    ${x}`).join('\n')}`;
  return err?.message ? `\n    ${err.type ?? 'Error'}: ${err.message}` : '';
};

/** Una linea legible: hora NIVEL #id [modulo] mensaje {datos}. La pila del error va debajo. */
export const formatear = (l: LineaLog, color = false): string => {
  const nivel = pintar((NOMBRE_NIVEL[l.level] ?? String(l.level)).padEnd(5), COLOR[l.level] ?? '0', color);
  const id = l.req?.id ? pintar(` #${l.req.id.slice(0, 8)}`, '36', color) : '';
  return `${formatearHora(l.time)} ${nivel}${id} [${l.modulo ?? '-'}] ${l.msg ?? ''}${datosExtra(l)}${detalleError(l.err)}`;
};

export interface Resumen {
  total: number;
  porNivel: Record<string, number>;
  porModulo: Record<string, number>;
  porEstado: Record<string, number>;
  masLentas: { ruta: string; ms: number }[];
  erroresFrecuentes: { mensaje: string; veces: number }[];
}

const contar = (mapa: Record<string, number>, clave: string) => {
  mapa[clave] = (mapa[clave] ?? 0) + 1;
};

const rutaDe = (l: LineaLog): string => `${l.req?.method} ${(l.req?.url ?? '').split('?')[0]}`;

const masLentas = (lineas: LineaLog[]) =>
  lineas
    .filter((l) => l.modulo === 'http' && l.duracionMs !== undefined)
    .map((l) => ({ ruta: rutaDe(l), ms: l.duracionMs ?? 0 }))
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 5);

const erroresFrecuentes = (lineas: LineaLog[]) => {
  const veces = new Map<string, number>();
  for (const l of lineas.filter((x) => x.level >= (NIVELES.error ?? 50))) {
    const clave = l.err?.message ?? l.msg ?? 'sin mensaje';
    veces.set(clave, (veces.get(clave) ?? 0) + 1);
  }
  return [...veces].map(([mensaje, n]) => ({ mensaje, veces: n })).sort((a, b) => b.veces - a.veces).slice(0, 5);
};

/** Panorama rapido: que esta fallando y que esta lento, sin leer linea por linea. */
export const resumir = (lineas: LineaLog[]): Resumen => {
  const r: Resumen = { total: lineas.length, porNivel: {}, porModulo: {}, porEstado: {}, masLentas: masLentas(lineas), erroresFrecuentes: erroresFrecuentes(lineas) };
  for (const l of lineas) {
    contar(r.porNivel, NOMBRE_NIVEL[l.level] ?? String(l.level));
    contar(r.porModulo, l.modulo ?? '-');
    if (l.res?.statusCode) contar(r.porEstado, String(l.res.statusCode));
  }
  return r;
};
