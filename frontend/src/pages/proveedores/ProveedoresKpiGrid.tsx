import { Building2, CheckCircle2, FileText, ShieldCheck } from 'lucide-react';
import type { Proveedor } from '@/api/compras';
import { KpiCard } from '@/components/ui/KpiCard';

export function ProveedoresKpiGrid({ lista }: { lista: Proveedor[] }) {
  const total = lista.length;
  const activos = lista.filter((p) => p.estado === 'ACTIVO').length;

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <KpiCard
        titulo="Total Proveedores"
        valor={total}
        icono={<Building2 className="h-5 w-5 text-cobalt" />}
        subtexto="Red de laboratorios B2B"
      />
      <KpiCard
        titulo="Proveedores Activos"
        valor={activos}
        icono={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
        subtexto="Habilitados para emitir OC"
      />
      <KpiCard
        titulo="Inactivos / Cuarentena"
        valor={total - activos}
        icono={<FileText className="h-5 w-5 text-amber-500" />}
        subtexto="Restringidos temporalmente"
      />
      <KpiCard
        titulo="Registro Sanitario"
        valor="100%"
        icono={<ShieldCheck className="h-5 w-5 text-emerald-600" />}
        subtexto="Homologados por AGEMED"
      />
    </div>
  );
}
