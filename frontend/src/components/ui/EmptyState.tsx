import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

interface Props {
  titulo: string;
  descripcion?: string;
  icono?: ReactNode;
  accion?: ReactNode;
}

export function EmptyState({ titulo, descripcion, icono, accion }: Props) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-surface/50 p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        {icono ?? <Inbox className="h-6 w-6" aria-hidden="true" />}
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-800">{titulo}</h3>
      {descripcion && <p className="mt-1 text-xs text-slate-500 max-w-sm">{descripcion}</p>}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}
