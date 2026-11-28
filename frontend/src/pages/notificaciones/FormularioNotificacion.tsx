import { useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import { toast } from 'sonner';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { apiNotificaciones, type CanalNotificacion } from '@/api/notificaciones';
import { textoError } from '@/api/client';
import { SelectorDestinatario } from './SelectorDestinatario';
import { CamposMensajeNotificacion } from './CamposMensajeNotificacion';

interface Props {
  onEnviado: () => void | Promise<void>;
  onExito: () => void;
}

export function FormularioNotificacion({ onEnviado, onExito }: Props) {
  const { t } = useIdioma();
  const [canal, setCanal] = useState<CanalNotificacion>('EMAIL');
  const [destino, setDestino] = useState('');
  const [asunto, setAsunto] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!destino.trim() || !asunto.trim() || !mensaje.trim()) return;
    setEnviando(true);
    setErrorLocal(null);
    try {
      await apiNotificaciones.enviar({ canal, destino, asunto, mensaje });
      toast.success('Notificación despachada con éxito');
      onExito();
      setDestino('');
      setAsunto('');
      setMensaje('');
      await onEnviado();
    } catch (err) {
      setErrorLocal(textoError(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-border-clean bg-surface p-5 shadow-sm space-y-4">
      <SelectorDestinatario canal={canal} destino={destino} onCambiarCanal={setCanal} onCambiarDestino={setDestino} />
      <CamposMensajeNotificacion asunto={asunto} mensaje={mensaje} onCambiarAsunto={setAsunto} onCambiarMensaje={setMensaje} />
      {errorLocal && (
        <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800">
          ⚠️ {errorLocal}
        </div>
      )}
      <button
        type="submit"
        disabled={enviando}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary-orange px-5 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 disabled:opacity-50 transition-colors"
      >
        <Send className="h-4 w-4" aria-hidden="true" />
        <span>{enviando ? t('comun.cargando') : t('notif.enviar')}</span>
      </button>
    </form>
  );
}
