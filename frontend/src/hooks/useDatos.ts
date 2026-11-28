import { useCallback, useEffect, useState } from 'react';
import { textoError } from '@/api/client';

export interface EstadoDatos<T> {
  datos: T | null;
  cargando: boolean;
  error: string | null;
  /** Vuelve a pedir los datos (despues de crear, aprobar, etc.). */
  recargar: () => void;
}

/**
 * Carga datos de la API con sus tres estados (cargando, error, datos). Se vuelve a pedir cuando cambia `deps`.
 * Evita repetir el mismo useEffect/try/catch en cada pagina.
 */
export function useDatos<T>(pedir: () => Promise<T>, deps: unknown[]): EstadoDatos<T> {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    pedir()
      .then((d) => vigente && (setDatos(d), setError(null)))
      .catch((e: unknown) => vigente && setError(textoError(e)))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `pedir` cambia en cada render; `deps` indica cuando recargar de verdad.
  }, [...deps, version]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  return { datos, cargando, error, recargar };
}
