import type { ReactNode } from 'react';

interface Props {
  titulo: string;
  subtitulo?: string;
  accion?: ReactNode;
  children?: ReactNode;
}

export function PageHeader({ titulo, subtitulo, accion, children }: Props) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-slate-600">{subtitulo}</p>}
      </div>
      {(accion || children) && (
        <div className="flex shrink-0 items-center gap-3">
          {accion}
          {children}
        </div>
      )}
    </div>
  );
}
