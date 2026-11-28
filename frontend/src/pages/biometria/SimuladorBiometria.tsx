import { useState } from 'react';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { useAuth } from '@/auth/AuthProvider';
import { apiBiometria, type ResultadoVerificacionBiometrica } from '@/api/biometria';
import { ApiError, textoError } from '@/api/client';
import { AlertaResultadoBiometria } from './AlertaResultadoBiometria';
import { SelectorRolBiometria } from './SelectorRolBiometria';

interface Props {
  onVerificado: () => void | Promise<void>;
}

const armarDenegado = (motivo: string, usuarioId: number, sucursalId: number): ResultadoVerificacionBiometrica => ({
  resultado: 'DENEGADO',
  autorizado: false,
  motivo: motivo || 'Acceso no autorizado: rol sin permisos sobre bodega de psicotrópicos',
  registro: {
    id: 0,
    usuarioId,
    sucursalId,
    fechaHora: new Date().toISOString(),
    operacion: 'ACCESO_BODEGA_CONTROLADOS',
    resultado: 'DENEGADO',
  },
});

export function SimuladorBiometria({ onVerificado }: Props) {
  const { t } = useIdioma();
  const { usuario } = useAuth();
  const [rol, setRol] = useState<string>(usuario?.rol ?? 'ENCARGADO_BODEGA');
  const [resultado, setResultado] = useState<ResultadoVerificacionBiometrica | null>(null);
  const [errorTecnico, setErrorTecnico] = useState<string | null>(null);
  const [verificando, setVerificando] = useState(false);

  const ejecutarVerificacion = async () => {
    setVerificando(true);
    setResultado(null);
    setErrorTecnico(null);
    const uId = usuario?.id ?? 1;
    const sId = usuario?.sucursalId ?? 1;
    try {
      const res = await apiBiometria.verificar({ usuarioId: uId, sucursalId: sId, rolNombre: rol, lectorSimulado: true });
      setResultado(res);
      await onVerificado();
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 403) {
        setResultado(armarDenegado(err.message, uId, sId));
        await onVerificado();
      } else {
        setErrorTecnico(textoError(err));
      }
    } finally {
      setVerificando(false);
    }
  };

  return (
    <div data-audit="consola-biometria" className="rounded-xl border border-border-clean bg-surface p-5 shadow-sm space-y-4">
      <h2 className="text-base font-bold text-slate-900">{t('biom.probarAcceso')}</h2>
      <SelectorRolBiometria rol={rol} verificando={verificando} onCambiarRol={setRol} onVerificar={() => void ejecutarVerificacion()} />
      {errorTecnico && (
        <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800">
          ⚠️ <strong>Fallo técnico de conexión o servicio:</strong> {errorTecnico}
        </div>
      )}
      {resultado && <AlertaResultadoBiometria resultado={resultado} />}
    </div>
  );
}
