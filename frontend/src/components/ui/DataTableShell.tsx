import type { ReactNode } from 'react';

interface Props {
  children: ReactNode;
  titulo?: string;
  className?: string;
  dataAudit?: string;
}

export function DataTableShell({ children, titulo, className = '', dataAudit }: Props) {
  return (
    <div data-audit={dataAudit} className={`overflow-hidden rounded-xl border border-border-clean bg-surface shadow-sm ${className}`}>
      {titulo && (
        <div className="border-b border-border-clean px-4 py-3 bg-slate-50/50">
          <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">{titulo}</h3>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-border-clean text-left text-sm [&_thead]:bg-slate-50/80 [&_thead_th]:px-4 [&_thead_th]:py-3 [&_thead_th]:text-xs [&_thead_th]:font-semibold [&_thead_th]:uppercase [&_thead_th]:tracking-wider [&_thead_th]:text-slate-600 [&_tbody_tr]:border-t [&_tbody_tr]:border-border-clean [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-slate-50/50 [&_tbody_td]:px-4 [&_tbody_td]:py-3.5 [&_tbody_td]:text-slate-800">
          {children}
        </table>
      </div>
    </div>
  );
}
