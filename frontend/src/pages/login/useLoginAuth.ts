import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { activar2fa, confirmar2fa, iniciarSesion, verificar2fa, type Activacion2fa, type ResultadoLogin } from '@/api/auth';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { useIdioma } from '@/i18n/IdiomaProvider';

export type Paso = { paso: 'credenciales' } | { paso: 'codigo'; tokenTemporal: string } | { paso: 'enrolar'; tokenTemporal: string; datos: Activacion2fa };
type Respuesta = ResultadoLogin | { estado: 'ACTIVADO' };

function parsearError(e: unknown, def: Parameters<ReturnType<typeof useIdioma>['t']>[0], t: ReturnType<typeof useIdioma>['t']): string {
  if (e instanceof ApiError && e.status === 423) return t('login.bloqueada');
  return e instanceof ApiError && e.status === 429 ? t('login.demasiados') : t(def);
}

export function useLoginAuth(desde: string) {
  const { t } = useIdioma();
  const { iniciar } = useAuth();
  const navegar = useNavigate();
  const [paso, setPaso] = useState<Paso>({ paso: 'credenciales' });
  const [credenciales, setCredenciales] = useState({ email: '', password: '' });
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const volver = () => { setPaso({ paso: 'credenciales' }); setCodigo(''); setError(null); };

  const resolver = async (r: Respuesta) => {
    if (r.estado === 'OK') {
      iniciar(r.token, r.usuario);
      navegar(desde, { replace: true });
      return;
    }
    setCodigo('');
    if (r.estado === 'REQUIERE_2FA') setPaso({ paso: 'codigo', tokenTemporal: r.tokenTemporal });
    if (r.estado === 'REQUIERE_ENROLAR_2FA') setPaso({ paso: 'enrolar', tokenTemporal: r.tokenTemporal, datos: await activar2fa(r.tokenTemporal) });
  };

  const enviar = (accion: () => Promise<Respuesta>, claveError: Parameters<typeof t>[0]) => async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      await resolver(await accion());
    } catch (err) {
      setError(parsearError(err, claveError, t));
    } finally {
      setEnviando(false);
    }
  };

  return {
    paso, credenciales, codigo, error, enviando, setCodigo, volver,
    cambiarCredencial: (campo: 'email' | 'password', val: string) => setCredenciales((c) => ({ ...c, [campo]: val })),
    enviarCredenciales: (e: FormEvent) => void enviar(() => iniciarSesion(credenciales.email, credenciales.password), 'login.error')(e),
    enviarCodigo: (e: FormEvent) => paso.paso === 'codigo' ? void enviar(() => verificar2fa(paso.tokenTemporal, codigo), 'login.2fa.error')(e) : undefined,
    enviarEnrolar: (e: FormEvent) => paso.paso === 'enrolar' ? void enviar(() => confirmar2fa(paso.tokenTemporal, codigo), 'login.2fa.error')(e) : undefined,
  };
}
