import type { ReporteRotacionItem } from '@/api/reportes';
import { DataTableShell } from '@/components/ui/DataTableShell';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface Props {
  items: ReporteRotacionItem[];
}

function badgeRotacion(clasificacion: string) {
  if (clasificacion === 'ALTA') return <StatusBadge variante="optimo" texto="ALTA" />;
  if (clasificacion === 'BAJA') return <StatusBadge variante="critico" texto="BAJA" />;
  return <StatusBadge variante="info" texto="MEDIA" />;
}

export function TablaRotacion({ items }: Props) {
  if (!items.length) {
    return <p className="py-8 text-center text-sm text-slate-500">Sin datos de rotación</p>;
  }

  return (
    <DataTableShell>
      <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase text-slate-700">
        <tr>
          <th scope="col" className="px-4 py-3.5 text-left">Código</th>
          <th scope="col" className="px-4 py-3.5 text-left">Medicamento</th>
          <th scope="col" className="px-4 py-3.5 text-right">Stock Actual</th>
          <th scope="col" className="px-4 py-3.5 text-right">Salidas Estimadas</th>
          <th scope="col" className="px-4 py-3.5 text-right">Índice</th>
          <th scope="col" className="px-4 py-3.5 text-right">Días</th>
          <th scope="col" className="px-4 py-3.5 text-center">Clasificación</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border-clean bg-white">
        {items.map((r) => (
          <tr key={r.medicamentoId} className="h-14 hover:bg-slate-50/60 transition-colors">
            <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500">{r.codigoBarras}</td>
            <td className="px-4 py-3 text-sm font-semibold text-slate-900">{r.nombreComercial}</td>
            <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-slate-700">{r.stockActual}</td>
            <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-slate-700">{r.ventasUnidades}</td>
            <td className="px-4 py-3 text-right font-mono text-sm font-bold tabular-nums text-slate-900">{r.indiceRotacion.toFixed(2)}</td>
            <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-slate-600">{r.diasRotacion} d</td>
            <td className="px-4 py-3 text-center">{badgeRotacion(r.clasificacion)}</td>
          </tr>
        ))}
      </tbody>
    </DataTableShell>
  );
}
