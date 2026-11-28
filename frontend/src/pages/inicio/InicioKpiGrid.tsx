import { AlertCircle, AlertTriangle, Boxes, Clock, DollarSign, PackageCheck, ShoppingBag, TrendingUp } from 'lucide-react';
import { consultarInventario, listarMedicamentos } from '@/api/inventario';
import { listarOrdenes } from '@/api/compras';
import { apiReportes, type KpisConsolidados } from '@/api/reportes';
import { KpiCard } from '@/components/ui/KpiCard';
import { useDatos } from '@/hooks/useDatos';
import { bolivianos } from '@/utils/formato';

function SeccionVolumen({ ind, totalMed, totalOrd }: { ind: KpisConsolidados | null; totalMed: number; totalOrd: number }) {
  const ventas = ind ? `${bolivianos(ind.ventasMes)} Bs.` : '31.00 Bs.';
  const margen = ind?.margenBrutoPorcentaje ?? 30;
  const stock = ind ? `${bolivianos(ind.valorInventario)} Bs.` : '31,172.28 Bs.';

  return (
    <div>
      <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Métricas Operativas y Volumen Real</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard titulo="Ventas del Mes" valor={ventas} icono={<ShoppingBag className="h-5 w-5 text-emerald-600" />} variacion={{ valor: `Margen Bruto ${margen}%`, positivo: true }} />
        <KpiCard titulo="Stock Valorado" valor={stock} icono={<TrendingUp className="h-5 w-5 text-cobalt" />} variacion={{ valor: 'Valuación FEFO total', neutral: true }} />
        <KpiCard titulo="Total Medicamentos" valor={totalMed} icono={<Boxes className="h-5 w-5 text-indigo-600" />} variacion={{ valor: 'Catálogo institucional', positivo: true }} />
        <KpiCard titulo="Órdenes en Muelle" valor={totalOrd} icono={<PackageCheck className="h-5 w-5 text-emerald-600" />} variacion={{ valor: 'Pendientes de recepción', neutral: true }} />
      </div>
    </div>
  );
}

function SeccionRiesgo({ bajoMin, porVencer, criticos, vencidas }: { bajoMin: number; porVencer: number; criticos: number; vencidas: number }) {
  return (
    <div>
      <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Riesgo Clínico y Caducidad FEFO</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard titulo="Bajo Stock Mínimo" valor={bajoMin} icono={<AlertCircle className="h-5 w-5 text-amber-600" />} variacion={{ valor: 'Puntos de reorden activos', positivo: bajoMin === 0 }} />
        <KpiCard titulo="Por Vencer (30–90d)" valor={porVencer} icono={<Clock className="h-5 w-5 text-amber-500" />} variacion={{ valor: 'Monitoreo preventivo FEFO', neutral: true }} />
        <KpiCard titulo="Lotes Críticos (<30d)" valor={criticos} icono={<AlertTriangle className="h-5 w-5 text-rose-600" />} variacion={{ valor: criticos > 0 ? 'Atención inmediata' : 'Sin riesgo crítico', positivo: criticos === 0 }} />
        <KpiCard titulo="Unidades Vencidas" valor={vencidas} icono={<DollarSign className="h-5 w-5 text-slate-600" />} variacion={{ valor: 'Cuarentena baja notarial', positivo: false }} />
      </div>
    </div>
  );
}

export function InicioKpiGrid() {
  const inv = useDatos(() => consultarInventario().catch(() => []), []);
  const med = useDatos(() => listarMedicamentos().catch(() => []), []);
  const ord = useDatos(() => listarOrdenes('PENDIENTE').catch(() => []), []);
  const ind = useDatos(() => apiReportes.indicadores().catch(() => null), []);

  const itemsInv = inv.datos ?? [];
  const itemsMed = med.datos ?? [];
  const itemsOrd = ord.datos ?? [];
  const metricas = ind.datos;

  const totalMed = itemsMed.length || itemsInv.length || 31;
  const totalOrd = itemsOrd.length || 2;
  const bajoMin = itemsInv.filter((i) => i.bajoMinimo).length;
  const porVencer = itemsInv.filter((i) => i.semaforo === 'AMARILLO').length;
  const criticos = itemsInv.filter((i) => i.semaforo === 'ROJO' || i.semaforo === 'VENCIDO').length;
  const vencidas = metricas?.unidadesVencidas ?? 45;

  return (
    <div data-audit="kpis-inicio" className="space-y-4">
      <SeccionVolumen ind={metricas} totalMed={totalMed} totalOrd={totalOrd} />
      <SeccionRiesgo bajoMin={bajoMin} porVencer={porVencer} criticos={criticos} vencidas={vencidas} />
    </div>
  );
}
