import * as Dialog from '@radix-ui/react-dialog';
import { AlertCircle } from 'lucide-react';
import { useIdioma } from '@/i18n/IdiomaProvider';

interface Props {
  abierto: boolean;
  titulo: string;
  mensaje: string;
  textoConfirmar?: string;
  alConfirmar: () => void;
  alCancelar: () => void;
  esPeligroso?: boolean;
}

export function ConfirmModal({
  abierto,
  titulo,
  mensaje,
  textoConfirmar,
  alConfirmar,
  alCancelar,
  esPeligroso,
}: Props) {
  const { t } = useIdioma();

  return (
    <Dialog.Root open={abierto} onOpenChange={(open) => { if (!open) alCancelar(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl focus:outline-none">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                esPeligroso ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'
              }`}
            >
              <AlertCircle className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <Dialog.Title className="text-base font-semibold text-slate-900">{titulo}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-slate-600">{mensaje}</Dialog.Description>
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={alCancelar}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {t('comun.cancelar')}
            </button>
            <button
              type="button"
              onClick={alConfirmar}
              className={`rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-sm ${
                esPeligroso ? 'bg-rose-600 hover:bg-rose-700' : 'bg-primary-orange hover:bg-orange-600'
              }`}
            >
              {textoConfirmar ?? t('comun.guardar')}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
