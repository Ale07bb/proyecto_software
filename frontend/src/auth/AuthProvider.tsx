import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { cerrarSesionApi, obtenerSesion, type Usuario } from '@/api/auth';
import { configurarSesion } from '@/api/client';
import { fijarUsuarioParaLogs } from '@/observabilidad/reportar';

const CLAVE_TOKEN = 'sigfar.token';

interface Contexto {
  usuario: Usuario | null;
  /** true mientras se restaura la sesion al abrir la aplicacion */
  cargando: boolean;
  iniciar: (token: string, usuario: Usuario) => void;
  salir: () => Promise<void>;
  tiene: (permiso: string) => boolean;
}

const AuthContext = createContext<Contexto | null>(null);

/**
 * Sesion en sessionStorage: se pierde al cerrar la pestana (menos tiempo expuesta que localStorage).
 * Los permisos se vuelven a pedir al servidor al recargar; nunca se confia en lo guardado.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState(() => sessionStorage.getItem(CLAVE_TOKEN) !== null);

  const limpiar = useCallback(() => {
    sessionStorage.removeItem(CLAVE_TOKEN);
    configurarSesion(null);
    setUsuario(null);
  }, []);

  useEffect(() => fijarUsuarioParaLogs(usuario?.id ?? null), [usuario]);

  useEffect(() => {
    configurarSesion(sessionStorage.getItem(CLAVE_TOKEN), limpiar);
    const guardado = sessionStorage.getItem(CLAVE_TOKEN);
    if (!guardado) return;
    obtenerSesion(guardado)
      .then(setUsuario)
      .catch(limpiar)
      .finally(() => setCargando(false));
  }, [limpiar]);

  const iniciar = useCallback((token: string, u: Usuario) => {
    sessionStorage.setItem(CLAVE_TOKEN, token);
    configurarSesion(token, limpiar);
    setUsuario(u);
  }, [limpiar]);

  const salir = useCallback(async () => {
    try {
      await cerrarSesionApi(); // deja el cierre de sesion en la bitacora
    } catch {
      /* si la sesion ya vencio, igual se limpia */
    }
    limpiar();
  }, [limpiar]);

  const valor = useMemo<Contexto>(
    () => ({ usuario, cargando, iniciar, salir, tiene: (p) => usuario?.permisos.includes(p) ?? false }),
    [usuario, cargando, iniciar, salir],
  );
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
