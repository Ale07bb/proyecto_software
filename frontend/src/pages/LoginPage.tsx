import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { useIdioma, type Idioma } from '@/i18n/IdiomaProvider';
import { FormCodigo, FormCredenciales } from './login/Formularios';
import { LoginBrandPanel } from './login/LoginBrandPanel';
import { LoginFormCard } from './login/LoginFormCard';
import { useLoginAuth } from './login/useLoginAuth';

function LoginSelectorIdioma() {
  const { t, idioma, cambiarIdioma } = useIdioma();
  return (
    <div className="flex justify-end p-2 sm:p-4">
      <select
        value={idioma}
        onChange={(e) => cambiarIdioma(e.target.value as Idioma)}
        aria-label={t('idioma.etiqueta')}
        className="rounded-lg border border-border-clean bg-surface px-2.5 py-1 text-xs font-medium text-slate-700 shadow-2xs focus:border-cobalt focus:outline-none"
      >
        <option value="es">Español</option>
        <option value="en">English</option>
      </select>
    </div>
  );
}

export function LoginPage() {
  const { usuario } = useAuth();
  const desde = (useLocation().state as { desde?: string } | null)?.desde ?? '/';
  const a = useLoginAuth(desde);

  if (usuario) return <Navigate to={desde} replace />;

  return (
    <div className="min-h-screen bg-canvas bg-[#F6F7F6] lg:grid lg:grid-cols-12">
      <LoginBrandPanel />
      <div className="relative flex min-h-screen flex-col justify-between p-4 sm:p-8 lg:col-span-5">
        <LoginSelectorIdioma />
        <main className="my-auto flex flex-col items-center">
          <LoginFormCard error={a.error}>
            {a.paso.paso === 'credenciales' && (
              <FormCredenciales {...a.credenciales} enviando={a.enviando} alCambiar={a.cambiarCredencial} alEnviar={a.enviarCredenciales} />
            )}
            {a.paso.paso === 'codigo' && (
              <FormCodigo codigo={a.codigo} enviando={a.enviando} alCambiar={a.setCodigo} alVolver={a.volver} alEnviar={a.enviarCodigo} />
            )}
            {a.paso.paso === 'enrolar' && (
              <FormCodigo codigo={a.codigo} enviando={a.enviando} alCambiar={a.setCodigo} enrolamiento={a.paso.datos} alVolver={a.volver} alEnviar={a.enviarEnrolar} />
            )}
          </LoginFormCard>
        </main>
        <footer className="text-center text-xs text-slate-400 py-2">
          &copy; {new Date().getFullYear()} CodeNexus Soft S.R.L. · SIGFAR
        </footer>
      </div>
    </div>
  );
}
