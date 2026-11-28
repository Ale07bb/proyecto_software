import { useIdioma } from '@/i18n/IdiomaProvider';
import type { CanalNotificacion } from '@/api/notificaciones';

interface Props {
  canal: CanalNotificacion;
  destino: string;
  onCambiarCanal: (c: CanalNotificacion) => void;
  onCambiarDestino: (d: string) => void;
}

const obtenerPlaceholder = (c: CanalNotificacion): string => {
  if (c === 'EMAIL') return 'ejemplo@farmacorp.bo';
  if (c === 'SMS') return '+591 70012345';
  return 'token-fcm-notificacion';
};

export function SelectorDestinatario({ canal, destino, onCambiarCanal, onCambiarDestino }: Props) {
  const { t } = useIdioma();
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div>
        <label htmlFor="canal-select" className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
          {t('notif.canal')}
        </label>
        <select
          id="canal-select"
          value={canal}
          onChange={(e) => onCambiarCanal(e.target.value as CanalNotificacion)}
          className="mt-1.5 h-11 w-full rounded-lg border border-border-clean bg-surface px-3 text-sm text-slate-900 focus:border-cobalt focus:ring-1 focus:ring-cobalt focus:outline-none"
        >
          <option value="EMAIL">EMAIL (SMTP)</option>
          <option value="SMS">SMS (Simulado W04)</option>
          <option value="PUSH">PUSH (Simulado W04)</option>
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="destino-input" className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
          {t('notif.destino')}
        </label>
        <input
          id="destino-input"
          type="text"
          value={destino}
          onChange={(e) => onCambiarDestino(e.target.value)}
          placeholder={obtenerPlaceholder(canal)}
          className="mt-1.5 h-11 w-full rounded-lg border border-border-clean bg-surface px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cobalt focus:ring-1 focus:ring-cobalt focus:outline-none"
          required
        />
      </div>
    </div>
  );
}
