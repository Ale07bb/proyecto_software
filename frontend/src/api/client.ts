/** Cliente HTTP unico. Todas las llamadas a la API pasan por aqui (token, errores y formato en un solo lugar). */

export class ApiError extends Error {
  /** Detalle de validacion del servidor y codigo de soporte (el requestId que quedo en los logs: npm run logs -- --id <codigo>). */
  readonly detalle?: unknown;
  readonly idPeticion?: string;

  constructor(
    public readonly status: number,
    public readonly codigo: string,
    mensaje: string,
    extra: { detalle?: unknown; idPeticion?: string } = {},
  ) {
    super(mensaje);
    this.name = 'ApiError';
    this.detalle = extra.detalle;
    this.idPeticion = extra.idPeticion;
  }
}

const BASE = import.meta.env.VITE_API_URL ?? '/api';

let tokenActual: string | null = null;
let alExpirarSesion: (() => void) | null = null;

/** Lo fija el AuthProvider: token vigente y accion a ejecutar si la API responde 401 con una sesion abierta. */
export const configurarSesion = (token: string | null, expiro?: () => void) => {
  tokenActual = token;
  if (expiro) alExpirarSesion = expiro;
};

/** Obtiene el token JWT actual para helpers autenticados de descarga e impresion. */
export const obtenerTokenActual = (): string | null =>
  tokenActual ?? (typeof window !== 'undefined' ? sessionStorage.getItem('sigfar.token') : null);

type Params = Record<string, string | number | undefined>;

interface Peticion {
  metodo: string;
  ruta: string;
  cuerpo?: unknown;
  params?: Params;
  /** Token explicito (pasos del login); si no, se usa el de la sesion. */
  token?: string;
}

const armarUrl = (ruta: string, params: Params = {}): string => {
  const query = new URLSearchParams(
    Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => [k, String(v)]),
  ).toString();
  return `${BASE}${ruta}${query ? `?${query}` : ''}`;
};

const cabeceras = (p: Peticion, idPeticion: string): Record<string, string> => {
  const bearer = p.token ?? tokenActual;
  return {
    Accept: 'application/json',
    'X-Request-Id': idPeticion,
    ...(p.cuerpo !== undefined && { 'Content-Type': 'application/json' }),
    ...(bearer && { Authorization: `Bearer ${bearer}` }),
  };
};

/** Convierte una respuesta de error en ApiError. La API responde siempre { codigo, mensaje, detalle?, idPeticion }. */
const errorDe = async (res: Response, idPeticion: string): Promise<ApiError> => {
  const c = (await res.json().catch(() => ({}))) as { codigo?: string; mensaje?: string; detalle?: unknown; idPeticion?: string };
  return new ApiError(res.status, c.codigo ?? 'ERROR', c.mensaje ?? `Error ${res.status}`, {
    detalle: c.detalle,
    idPeticion: c.idPeticion ?? res.headers.get('X-Request-Id') ?? idPeticion,
  });
};

async function pedir<T>(p: Peticion): Promise<T> {
  const idPeticion = crypto.randomUUID();
  const res = await fetch(armarUrl(p.ruta, p.params), {
    method: p.metodo,
    headers: cabeceras(p, idPeticion),
    body: p.cuerpo === undefined ? undefined : JSON.stringify(p.cuerpo),
  }).catch(() => {
    // fetch solo falla por red caida, CORS o servidor apagado: no hay respuesta que leer.
    throw new ApiError(0, 'SIN_CONEXION', 'No se pudo conectar con el servidor', { idPeticion });
  });
  if (!res.ok) {
    // Sesion vencida: se cierra (salvo en el login, donde 401 significa credenciales incorrectas).
    if (res.status === 401 && tokenActual && !p.token) alExpirarSesion?.();
    throw await errorDe(res, idPeticion);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export const apiGet = <T>(ruta: string, params?: Params, token?: string) => pedir<T>({ metodo: 'GET', ruta, params, token });
export const apiPost = <T>(ruta: string, cuerpo?: unknown, token?: string) => pedir<T>({ metodo: 'POST', ruta, cuerpo: cuerpo ?? {}, token });
export const apiPut = <T>(ruta: string, cuerpo: unknown) => pedir<T>({ metodo: 'PUT', ruta, cuerpo });
export const apiDelete = (ruta: string) => pedir<void>({ metodo: 'DELETE', ruta });

function formatearZod(obj: Record<string, unknown>): string | null {
  if (!('fieldErrors' in obj && obj.fieldErrors && typeof obj.fieldErrors === 'object')) return null;
  const fErrors = obj.fieldErrors as Record<string, unknown>;
  const errores: string[] = [];
  for (const [campo, errs] of Object.entries(fErrors)) {
    if (Array.isArray(errs) && errs.length > 0 && typeof errs[0] === 'string') {
      errores.push(`${campo}: ${errs[0]}`);
    }
  }
  return errores.length > 0 ? errores.join('; ') : null;
}

function formatearDetalle(detalle: unknown): string | null {
  if (!detalle || typeof detalle !== 'object') {
    return typeof detalle === 'string' && detalle.trim().length > 0 ? detalle : null;
  }
  const obj = detalle as Record<string, unknown>;
  const deZod = formatearZod(obj);
  if (deZod) return deZod;
  if ('disponible' in obj && 'solicitado' in obj) {
    return `Disponible: ${String(obj.disponible)}, solicitado: ${String(obj.solicitado)}`;
  }
  if ('minimoAceptado' in obj) {
    return `Mínimo aceptado: ${String(obj.minimoAceptado)} (al menos 180 días de vida útil)`;
  }
  const entradas = Object.entries(obj).filter(([, v]) => typeof v === 'string');
  return entradas.length > 0 ? entradas.map(([k, v]) => `${k}: ${String(v)}`).join('; ') : null;
}

/** Texto para mostrar al usuario: en fallos del servidor agrega el codigo de soporte para poder rastrearlo en los logs. */
export const textoError = (e: unknown): string => {
  if (e instanceof ApiError) {
    const detalle = formatearDetalle(e.detalle);
    let msg = e.message;
    if (e.codigo === 'LOTE_VIDA_UTIL_INSUFICIENTE') {
      msg = `Rechazado: La fecha de vencimiento debe superar los 180 días (6 meses) de vida útil — ${e.message}`;
    } else if (msg.toLowerCase().includes('datos invalidos') && detalle) {
      msg = `Rechazo de validación: ${detalle}`;
    } else if (detalle && !msg.includes(detalle)) {
      msg = `${msg} (${detalle})`;
    }
    if (e.status >= 500 && e.idPeticion) {
      return `${msg} (código de soporte: ${e.idPeticion})`;
    }
    return msg;
  }
  return e instanceof Error ? e.message : 'Error desconocido';
};
