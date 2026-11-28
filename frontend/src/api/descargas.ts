import { toast } from 'sonner';
import { obtenerTokenActual } from './client';

export type ModuloDescarga =
  | 'reportes'
  | 'contabilidad'
  | 'transferencias'
  | 'ventas'
  | 'compras'
  | 'auditoria';

const BASE = import.meta.env.VITE_API_URL ?? '/api';

function extraerNombre(disposition: string | null, fallback: string): string {
  if (!disposition) return fallback;
  const match = disposition.match(/filename="?([^";]+)"?/i);
  return match?.[1] ? match[1].trim() : fallback;
}

export function dispararDescargaNavegador(blob: Blob, nombreArchivo: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

async function procesarRespuestaError(res: Response): Promise<string> {
  try {
    const errorJson = (await res.json()) as { mensaje?: string; codigo?: string };
    return errorJson.mensaje || `Error al procesar descarga (${res.status})`;
  } catch {
    return `Error HTTP ${res.status}: ${res.statusText || 'Error en servidor'}`;
  }
}

/**
 * Descarga archivos directamente desde endpoints protegidos de la API usando JWT activo.
 * Previene el fallo 401 NO_AUTENTICADO causado por window.open o enlaces directos <a href>.
 */
export async function descargarDesdeApi(
  rutaRelativa: string,
  nombreFallback: string,
): Promise<{ nombreArchivo: string; rutaLocal: string | null }> {
  const token = obtenerTokenActual();
  if (!token) {
    const err = 'No hay sesión activa para descargar el documento';
    toast.error(err);
    throw new Error(err);
  }

  const url = `${BASE}${rutaRelativa.startsWith('/') ? rutaRelativa : `/${rutaRelativa}`}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const msg = await procesarRespuestaError(res);
    toast.error(msg);
    throw new Error(msg);
  }

  const blob = await res.blob();
  const nombreArchivo = extraerNombre(res.headers.get('Content-Disposition'), nombreFallback);
  const rutaLocal = res.headers.get('X-Archivo-Local');

  dispararDescargaNavegador(blob, nombreArchivo);

  const detalleLocal = rutaLocal ? ` (Copia: ${rutaLocal})` : '';
  toast.success(`Descarga completada: ${nombreArchivo}${detalleLocal}`);

  return { nombreArchivo, rutaLocal };
}

/** Abre un PDF protegido en una pestaña temporal usando Blob autenticado para visualización e impresión limpia. */
export async function abrirPdfAutenticado(rutaRelativa: string): Promise<void> {
  const token = obtenerTokenActual();
  if (!token) {
    const err = 'No hay sesión activa para visualizar el documento';
    toast.error(err);
    throw new Error(err);
  }

  const url = `${BASE}${rutaRelativa.startsWith('/') ? rutaRelativa : `/${rutaRelativa}`}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const msg = await procesarRespuestaError(res);
    toast.error(msg);
    throw new Error(msg);
  }

  const blob = await res.blob();
  const blobPdf = new Blob([blob], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blobPdf);

  window.open(blobUrl, '_blank');
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}

function convertirBlobABase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      const base64 = dataUrl.split(',')[1] ?? '';
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Para documentos generados en el frontend (ej. Estados Financieros):
 * Dispara la descarga local en el navegador del usuario y envía copia al backend para respaldo en sigfar/descargas/<modulo>/.
 */
export async function descargarYArchivarBlobLocal(
  blob: Blob,
  nombreArchivo: string,
  modulo: ModuloDescarga,
): Promise<{ nombreArchivo: string; rutaLocal?: string }> {
  dispararDescargaNavegador(blob, nombreArchivo);

  let rutaLocal: string | undefined;
  try {
    const token = obtenerTokenActual();
    if (token) {
      const base64 = await convertirBlobABase64(blob);
      const res = await fetch(`${BASE}/descargas/archivar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ modulo, nombreArchivo, contenidoBase64: base64 }),
      });
      if (res.ok) {
        const data = (await res.json()) as { rutaLocal?: string };
        rutaLocal = data.rutaLocal;
      }
    }
  } catch {
    /* El respaldo local en backend es complementario, la descarga en navegador ya se ejecutó */
  }

  const detalle = rutaLocal ? ` (Copia: ${rutaLocal})` : '';
  toast.success(`Archivo generado: ${nombreArchivo}${detalle}`);

  return { nombreArchivo, rutaLocal };
}
