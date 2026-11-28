import type { ReactNode } from 'react';

export const estiloCampo = 'w-full rounded border border-slate-400 px-3 py-2';

interface Props {
  id: string;
  etiqueta: string;
  /** Texto de ayuda bajo el campo (se enlaza con aria-describedby). */
  ayuda?: string;
  children: (propsDelControl: { id: string; className: string; 'aria-describedby'?: string }) => ReactNode;
}

/** Etiqueta + control + ayuda, correctamente asociados (accesibilidad): el control recibe sus props por render-prop. */
export function Campo({ id, etiqueta, ayuda, children }: Props) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{etiqueta}</label>
      {children({ id, className: estiloCampo, ...(ayuda && { 'aria-describedby': `${id}-ayuda` }) })}
      {ayuda && <p id={`${id}-ayuda`} className="mt-1 text-xs text-slate-600">{ayuda}</p>}
    </div>
  );
}
