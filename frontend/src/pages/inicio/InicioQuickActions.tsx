import { Link } from 'react-router-dom';
import { AlertTriangle, BarChart3, Boxes, Building2, Receipt, Truck } from 'lucide-react';
import type { ReactNode } from 'react';

interface Accion {
  ruta: string;
  etiqueta: string;
  icono: ReactNode;
  estilo: string;
}

const ACCIONES: Accion[] = [
  { ruta: '/ventas', etiqueta: 'Nueva Venta', icono: <Receipt className="h-5 w-5 text-[#059669]" />, estilo: 'qa-box-venta bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]' },
  { ruta: '/inventario', etiqueta: 'Recibir Lote', icono: <Boxes className="h-5 w-5 text-blue-600" />, estilo: 'qa-box-recibir bg-blue-50 text-blue-600 border border-blue-100' },
  { ruta: '/transferencias', etiqueta: 'Transferir Stock', icono: <Truck className="h-5 w-5 text-indigo-600" />, estilo: 'qa-box-transferir bg-indigo-50 text-indigo-600 border border-indigo-100' },
  { ruta: '/alertas', etiqueta: 'Alertas FEFO', icono: <AlertTriangle className="h-5 w-5 text-[#DC2626]" />, estilo: 'qa-box-alertas bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]' },
  { ruta: '/proveedores', etiqueta: 'Gestión Proveedores', icono: <Building2 className="h-5 w-5 text-cyan-600" />, estilo: 'qa-box-proveedores bg-cyan-50 text-cyan-600 border border-cyan-100' },
  { ruta: '/reportes', etiqueta: 'Ver Reportes', icono: <BarChart3 className="h-5 w-5 text-purple-600" />, estilo: 'qa-box-reportes bg-purple-50 text-purple-600 border border-purple-100' },
];

export function InicioQuickActions() {
  return (
    <section data-audit="quick-actions" aria-label="Acciones rápidas" className="rounded-xl border border-border-clean bg-surface p-4 shadow-sm">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Acciones Rápidas</h2>
      <div className="grid grid-cols-3 gap-3 lg:grid-cols-6">
        {ACCIONES.map((a) => (
          <Link
            key={a.ruta}
            to={a.ruta}
            className="flex flex-col items-center gap-2 rounded-lg border border-transparent p-2 text-center transition-all hover:border-border-clean hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-cobalt"
          >
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl shadow-xs ${a.estilo}`}>
              {a.icono}
            </div>
            <span className="text-xs font-medium text-slate-800">{a.etiqueta}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
