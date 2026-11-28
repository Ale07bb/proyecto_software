import { useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { Activacion2fa } from '@/api/auth';
import { Campo } from '@/components/Campo';
import { useIdioma } from '@/i18n/IdiomaProvider';

const boton = 'h-11 w-full rounded-lg bg-primary-orange px-4 font-semibold text-white shadow-sm transition-colors hover:bg-orange-600 disabled:opacity-60';

interface Comun {
  enviando: boolean;
  alEnviar: (e: FormEvent) => void;
}

interface CredencialesProps extends Comun {
  email: string;
  password: string;
  alCambiar: (campo: 'email' | 'password', valor: string) => void;
}

export function FormCredenciales({ email, password, alCambiar, enviando, alEnviar }: CredencialesProps) {
  const { t } = useIdioma();
  const [verClave, setVerClave] = useState(false);

  return (
    <form className="space-y-4" onSubmit={alEnviar}>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t('login.titulo')}</h1>
        <p className="mt-1 text-sm text-slate-500">{t('app.lema')}</p>
      </div>
      <Campo id="email" etiqueta={t('login.correo')}>
        {(p) => (
          <input
            {...p}
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => alCambiar('email', e.target.value)}
            className="h-11 w-full rounded-lg border border-border-clean px-3.5 text-[15px] focus:border-cobalt focus:outline-none"
          />
        )}
      </Campo>
      <Campo id="password" etiqueta={t('login.clave')}>
        {(p) => (
          <div className="relative">
            <input
              {...p}
              type={verClave ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => alCambiar('password', e.target.value)}
              className="h-11 w-full rounded-lg border border-border-clean px-3.5 pr-10 text-[15px] focus:border-cobalt focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setVerClave((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label={verClave ? 'Ocultar contraseña' : 'Ver contraseña'}
            >
              {verClave ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        )}
      </Campo>
      <button type="submit" disabled={enviando} className={boton}>
        {enviando ? t('login.verificando') : t('login.entrar')}
      </button>
    </form>
  );
}

interface CodigoProps extends Comun {
  codigo: string;
  alCambiar: (valor: string) => void;
  alVolver?: () => void;
  enrolamiento?: Activacion2fa;
}

export function FormCodigo({ codigo, alCambiar, enviando, alEnviar, enrolamiento, alVolver }: CodigoProps) {
  const { t } = useIdioma();

  return (
    <form className="space-y-4" onSubmit={alEnviar}>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">{enrolamiento ? t('login.enrolar.titulo') : t('login.2fa.titulo')}</h1>
      <p className="text-sm text-slate-600">{enrolamiento ? t('login.enrolar.ayuda') : t('login.2fa.ayuda')}</p>
      {enrolamiento && (
        <div className="rounded-xl border border-border-clean bg-slate-50 p-4 text-center">
          <img src={enrolamiento.qr} alt="Código QR para la aplicación autenticadora" className="mx-auto h-44 w-44 rounded-lg shadow-sm" />
          <p className="mt-2 break-all text-xs text-slate-600">{t('login.enrolar.secreto')}: <code className="rounded bg-white px-1 py-0.5 border">{enrolamiento.secreto}</code></p>
        </div>
      )}
      <Campo id="codigo" etiqueta={t('login.2fa.codigo')}>
        {(p) => (
          <input
            {...p}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            required
            value={codigo}
            onChange={(e) => alCambiar(e.target.value)}
            className="h-11 w-full rounded-lg border border-border-clean px-3.5 text-center text-lg tracking-widest font-mono focus:border-cobalt focus:outline-none"
          />
        )}
      </Campo>
      <button type="submit" disabled={enviando} className={boton}>
        {enrolamiento ? t('login.enrolar.activar') : t('login.2fa.verificar')}
      </button>
      {alVolver && (
        <button
          type="button"
          onClick={alVolver}
          disabled={enviando}
          className="w-full text-center text-sm font-medium text-slate-600 hover:text-slate-900 hover:underline"
        >
          ← {t('login.2fa.volver')}
        </button>
      )}
    </form>
  );
}
