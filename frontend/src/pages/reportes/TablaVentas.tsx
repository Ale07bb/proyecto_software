import type { ReporteVentaItem } from '@/api/reportes';
import { DataTableShell } from '@/components/ui/DataTableShell';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface Props {
  items: ReporteVentaItem[];
}

export function TablaVentas({ items }: Props) {
  if (!items.length) {
    return <p className="py-8 text-center text-sm text-slate-500">Sin datos de ventas</p>;
  }

  return (
    <DataTableShell>
      <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase text-slate-700">
        <tr>
          <th scope="col" className="px-4 py-3.5 text-left">Nro Factura</th>
          <th scope="col" className="px-4 py-3.5 text-left">Fecha</th>
          <th scope="col" className="px-4 py-3.5 text-left">Sucursal</th>
          <th scope="col" className="px-4 py-3.5 text-right">Total Bruto</th>
          <th scope="col" className="px-4 py-3.5 text-right">Total Neto</th>
          <th scope="col" className="px-4 py-3.5 text-center">Estado</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border-clean bg-white">
        {items.map((v) => (
          <tr key={v.id} className="h-14 hover:bg-slate-50/60 transition-colors">
            <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">{v.nroFactura}</td>
            <td className="px-4 py-3 text-sm text-slate-600">{v.fecha}</td>
            <td className="px-4 py-3 text-sm text-slate-700">{v.sucursalNombre}</td>
            <td className="px-4 py-3 text-right font-mono text-sm font-semibold tabular-nums text-slate-900">
              {v.totalBruto.toFixed(2)} Bs.
            </td>
            <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-slate-700">
              {v.totalNeto.toFixed(2)} Bs.
            </td>
            <td className="px-4 py-3 text-center">
              <StatusBadge
                variante={v.estado === 'COMPLETADA' || v.estado === 'VALIDA' ? 'optimo' : 'critico'}
                texto={v.estado}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </DataTableShell>
  );
}
