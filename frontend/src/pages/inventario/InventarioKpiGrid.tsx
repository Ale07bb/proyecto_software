import { AlertTriangle, Clock, ShieldCheck } from 'lucide-react';
import type { ItemInventario } from '@/api/inventario';
import { KpiCard } from '@/components/ui/KpiCard';

export function InventarioKpiGrid({ items }: { items: ItemInventario[] }) {
  const criticos = items.filter((i) => i.semaforo === 'ROJO' || i.bajoMinimo).length;
  const preventivos = items.filter((i) => i.semaforo === 'AMARILLO' || i.enReorden).length;
  const optimos = items.filter((i) => i.semaforo === 'VERDE' && !i.bajoMinimo && !i.enReorden).length;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <KpiCard
        titulo="Óptimo (> 90 días)"
        valor={optimos}
        icono={<ShieldCheck className="h-5 w-5 text-emerald-600" />}
        subtexto="Lotes con vencimiento mayor a 90 días"
        colorBorde="border-emerald-500"
      />
      <KpiCard
        titulo="Preventivo (30–90 días)"
        valor={preventivos}
        icono={<Clock className="h-5 w-5 text-amber-500" />}
        subtexto="Monitoreo prioritario FEFO"
        colorBorde="border-amber-500"
      />
      <KpiCard
        titulo="Crítico (< 30 días)"
        valor={criticos}
        icono={<AlertTriangle className="h-5 w-5 text-rose-600" />}
        subtexto="Riesgo de caducidad o bajo stock"
        colorBorde="border-rose-500"
      />
    </div>
  );
}
