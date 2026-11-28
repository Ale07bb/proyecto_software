import { apiPost } from '@/api/client';

/** Tope por sesion de navegador: un error en bucle no debe inundar el servidor. */
const MAX_REPORTES = 10;
const VENTANA_REPETIDOS_MS = 5000;

let enviados = 0;
let usuarioId: number | undefined;
let ultimo: { mensaje: string; hora: number } | null = null;

/** Lo fija el AuthProvider para que cada reporte sepa de quien es (sin datos personales). */
export const fijarUsuarioParaLogs = (id: number | null) => {
  usuarioId = id ?? undefined;
};

export const reiniciarReportes = () => {
  enviados = 0;
  ultimo = null;
};

const recortar = (texto: string | undefined, max: number) => (texto ? texto.slice(0, max) : undefined);

export interface ErrorReportado {
  /** Codigo de soporte que se muestra al usuario; llega al log como idPeticion. */
  idIncidente: string;
}

/**
 * Envia un error del navegador al log del servidor (POST /api/logs/cliente).
 * Nunca lanza: reportar un fallo no puede provocar otro. Descarta repetidos seguidos y pasado el tope por sesion.
 */
export function reportarError(error: unknown, origen: string, idIncidente: string = crypto.randomUUID()): ErrorReportado {
  const mensaje = error instanceof Error ? error.message : String(error);
  if (import.meta.env.DEV) console.error(`[${origen}]`, error);

  const ahora = Date.now();
  const repetido = ultimo !== null && ultimo.mensaje === mensaje && ahora - ultimo.hora < VENTANA_REPETIDOS_MS;
  ultimo = { mensaje, hora: ahora };
  if (repetido || enviados >= MAX_REPORTES) return { idIncidente };
  enviados += 1;

  void apiPost('/logs/cliente', {
    nivel: 'error',
    mensaje: recortar(mensaje, 500) || 'Error sin mensaje',
    origen,
    pila: recortar(error instanceof Error ? error.stack : undefined, 4000),
    // Solo la ruta: la query puede llevar datos del usuario.
    url: window.location.pathname,
    idPeticion: idIncidente,
    usuarioId,
  }).catch(() => undefined);
  return { idIncidente };
}

/** Captura lo que escapa a React: errores de scripts y promesas rechazadas sin catch. */
export function instalarManejadoresGlobales(): () => void {
  const alError = (e: ErrorEvent) => reportarError(e.error ?? e.message, 'window.onerror');
  const alRechazo = (e: PromiseRejectionEvent) => reportarError(e.reason, 'unhandledrejection');
  window.addEventListener('error', alError);
  window.addEventListener('unhandledrejection', alRechazo);
  return () => {
    window.removeEventListener('error', alError);
    window.removeEventListener('unhandledrejection', alRechazo);
  };
}
