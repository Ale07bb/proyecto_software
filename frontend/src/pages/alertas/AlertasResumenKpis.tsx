import { AlertCircle, AlertTriangle } from 'lucide-react';
import type { Alerta } from '@/api/inventario';
import { KpiCard } from '@/components/ui/KpiCard';

export function AlertasResumenKpis({ alertas }: { alertas: Alerta[] }) {
  const criticas = alertas.filter((a) => a.nivel === 'ROJO').length;
  const preventivas = alertas.filter((a) => a.nivel === 'AMARILLO').length;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <KpiCard
        titulo="Alertas Críticas (Rojo)"
        valor={criticas}
        icono={<div className="rounded-lg bg-rose-50 p-1.5 text-rose-600 border border-rose-100"><AlertTriangle className="h-5 w-5" /></div>}
        subtexto="Lotes vencidos o stock bajo mínimo"
        colorBorde="border-rose-500"
      />
      <KpiCard
        titulo="Alertas Preventivas (Ámbar)"
        valor={preventivas}
        icono={<div className="rounded-lg bg-amber-50 p-1.5 text-amber-600 border border-amber-100"><AlertCircle className="h-5 w-5" /></div>}
        subtexto="Punto de reorden o vencimiento próximo"
        colorBorde="border-amber-500"
      />
    </div>
  );
}
