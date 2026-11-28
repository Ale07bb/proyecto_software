import { useIdioma } from '@/i18n/IdiomaProvider';

interface Props {
  asunto: string;
  mensaje: string;
  onCambiarAsunto: (val: string) => void;
  onCambiarMensaje: (val: string) => void;
}

export function CamposMensajeNotificacion({
  asunto,
  mensaje,
  onCambiarAsunto,
  onCambiarMensaje,
}: Props) {
  const { t } = useIdioma();
  return (
    <>
      <div>
        <label htmlFor="asunto-input" className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
          {t('notif.asunto')}
        </label>
        <input
          id="asunto-input"
          type="text"
          value={asunto}
          onChange={(e) => onCambiarAsunto(e.target.value)}
          className="mt-1.5 h-11 w-full rounded-lg border border-border-clean bg-surface px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cobalt focus:ring-1 focus:ring-cobalt focus:outline-none"
          required
        />
      </div>
      <div>
        <label htmlFor="mensaje-input" className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
          {t('notif.mensaje')}
        </label>
        <textarea
          id="mensaje-input"
          rows={3}
          value={mensaje}
          onChange={(e) => onCambiarMensaje(e.target.value)}
          className="mt-1.5 w-full rounded-lg border border-border-clean bg-surface p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cobalt focus:ring-1 focus:ring-cobalt focus:outline-none"
          required
        />
      </div>
    </>
  );
}
