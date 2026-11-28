import type { ResumenFiscal } from '@/api/reportes';
import { DataTableShell } from '@/components/ui/DataTableShell';

interface Props {
  fiscal: ResumenFiscal | null;
}

export function TablaFiscal({ fiscal }: Props) {
  if (!fiscal) {
    return <p className="py-8 text-center text-sm text-slate-500">Sin datos fiscales para el período</p>;
  }

  const filas = [
    { concepto: 'Ventas Totales Facturadas', monto: fiscal.totalVentasBrutas, nota: 'Total facturado en POS' },
    { concepto: 'Base Imponible Neta (87%)', monto: fiscal.baseImponibleVentas, nota: 'Ingreso computable' },
    { concepto: 'Débito Fiscal IVA (13%)', monto: fiscal.debitoFiscalIva, nota: 'Generado por ventas' },
    { concepto: 'Compras de Mercadería Facturada', monto: fiscal.totalComprasBrutas, nota: 'Adquisición con factura' },
    { concepto: 'Crédito Fiscal IVA (13%)', monto: fiscal.creditoFiscalIva, nota: 'Deducible de compras' },
    { concepto: 'Saldo IVA a Favor del Fisco', monto: fiscal.saldoIvaFavorFisco, nota: 'A cancelar al SIN' },
    { concepto: 'Saldo IVA a Favor Contribuyente', monto: fiscal.saldoIvaFavorContribuyente, nota: 'Crédito transferible' },
    { concepto: 'Impuesto a las Transacciones IT (3%)', monto: fiscal.impuestoTransaccionesIt, nota: 'Formulario F-400 SIN' },
  ];

  return (
    <DataTableShell>
      <thead className="bg-[#F8FAFC] text-xs font-semibold uppercase text-slate-700">
        <tr>
          <th scope="col" className="px-4 py-3.5 text-left">Concepto Tributario (Ley 843)</th>
          <th scope="col" className="px-4 py-3.5 text-right">Monto (Bs.)</th>
          <th scope="col" className="px-4 py-3.5 text-left">Nota Explicativa</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border-clean bg-white">
        {filas.map((f) => (
          <tr key={f.concepto} className="h-14 hover:bg-slate-50/60 transition-colors">
            <td className="px-4 py-3 text-sm font-semibold text-slate-900">{f.concepto}</td>
            <td className="px-4 py-3 text-right font-mono text-sm font-bold tabular-nums text-slate-900">
              {f.monto.toFixed(2)} Bs.
            </td>
            <td className="px-4 py-3 text-xs text-slate-500">{f.nota}</td>
          </tr>
        ))}
      </tbody>
    </DataTableShell>
  );
}
