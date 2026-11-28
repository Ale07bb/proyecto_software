import { useState, useEffect } from 'react';
import { obtenerDuPontYCCC, type DuPontYCCCResponse } from '@/api/contabilidad';
import { bolivianos, porcentaje } from '@/utils/formato';

interface Props {
  gestionId: number;
}

function obtenerColorEstadoCCC(estado: 'OPTIMO' | 'ADECUADO' | 'CRITICO') {
  if (estado === 'OPTIMO') return 'bg-emerald/10 text-emerald border-emerald';
  if (estado === 'ADECUADO') return 'bg-amber-50 text-amber-700 border-amber-300';
  return 'bg-red-50 text-red-700 border-red-300';
}

function obtenerDiagnosticoTexto(estado: 'OPTIMO' | 'ADECUADO' | 'CRITICO') {
  if (estado === 'OPTIMO') {
    return 'Excelente gestión de capital de trabajo: El flujo operativo regresa rápidamente a caja para reinvertir en inventario FEFO.';
  }
  if (estado === 'ADECUADO') {
    return 'Gestión dentro de parámetros comerciales normales para cadenas de farmacias en Bolivia.';
  }
  return 'Alerta de liquidez: La permanencia de inventario y cuentas por cobrar supera el plazo otorgado por droguerías y proveedores.';
}

function ArbolDuPontCard({ data }: { data: DuPontYCCCResponse['dupont'] }) {
  const esPerdida = data.utilidadNeta < 0;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-base font-bold text-slate-800">Descomposición DuPont de 3 Factores (ROE)</h3>
          <p className="text-xs text-slate-500">Rentabilidad Financiera descompuesta en Margen, Eficiencia y Apalancamiento</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <span className="text-xs font-semibold text-slate-400 uppercase">ROA (Activos)</span>
            <p className={`text-lg font-bold ${esPerdida ? 'text-red-600' : 'text-cobalt'}`}>{porcentaje(data.roa)}</p>
          </div>
          <div className={`rounded-lg px-4 py-2 border text-right ${esPerdida ? 'bg-red-50 border-red-200' : 'bg-blue-50 border-blue-200'}`}>
            <span className={`text-xs font-bold uppercase ${esPerdida ? 'text-red-700' : 'text-cobalt'}`}>
              {esPerdida ? 'ROE (Pérdida)' : 'ROE (Patrimonio)'}
            </span>
            <p className={`text-2xl font-black ${esPerdida ? 'text-red-700' : 'text-slate-800'}`}>{porcentaje(data.roe)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded border border-slate-200 bg-slate-50/50 p-4">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">1. Margen Neto</span>
          <p className={`mt-1 text-2xl font-bold ${esPerdida ? 'text-red-600' : 'text-slate-800'}`}>{porcentaje(data.margenNeto)}</p>
          <p className="mt-2 text-xs font-mono text-slate-500">Utilidad Neta ÷ Ventas</p>
          <p className="mt-1 text-xs text-slate-600">{esPerdida ? 'Margen deficitario: costos superan ingresos facturados.' : 'Eficiencia en costos y precios por dispensación.'}</p>
        </div>

        <div className="rounded border border-slate-200 bg-slate-50/50 p-4">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">2. Rotación Activos</span>
          <p className="mt-1 text-2xl font-bold text-slate-800">{data.rotacionActivos.toFixed(2)}x</p>
          <p className="mt-2 text-xs font-mono text-slate-500">Ventas ÷ Activo Total</p>
          <p className="mt-1 text-xs text-slate-600">Productividad del capital invertido en locales y stock.</p>
        </div>

        <div className="rounded border border-slate-200 bg-slate-50/50 p-4">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">3. Apalancamiento</span>
          <p className="mt-1 text-2xl font-bold text-slate-800">{data.multiplicadorApalancamiento.toFixed(2)}x</p>
          <p className="mt-2 text-xs font-mono text-slate-500">Activo Total ÷ Patrimonio</p>
          <p className="mt-1 text-xs text-slate-600">Multiplicador de fondos ajenos sobre el patrimonio.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-slate-100 pt-3 text-xs">
        <div><span className="text-slate-400">Utilidad Neta:</span> <p className={`font-bold ${esPerdida ? 'text-red-600' : 'text-slate-700'}`}>{bolivianos(data.utilidadNeta)} Bs.</p></div>
        <div><span className="text-slate-400">Ventas Totales:</span> <p className="font-bold text-slate-700">{bolivianos(data.ventasTotales)} Bs.</p></div>
        <div><span className="text-slate-400">Activo Total:</span> <p className="font-bold text-slate-700">{bolivianos(data.activoTotal)} Bs.</p></div>
        <div><span className="text-slate-400">Patrimonio Total:</span> <p className="font-bold text-slate-700">{bolivianos(data.patrimonioTotal)} Bs.</p></div>
      </div>
    </div>
  );
}

function DetalleMetricasCCCStrip({ ccc }: { ccc: DuPontYCCCResponse['ccc'] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 border-t border-slate-100 pt-3 text-xs">
      <div><span className="text-slate-400">Inv. Promedio:</span> <p className="font-bold text-slate-700">{bolivianos(ccc.inventarioPromedio)} Bs.</p></div>
      <div><span className="text-slate-400">Costo Ventas:</span> <p className="font-bold text-slate-700">{bolivianos(ccc.costoVentas)} Bs.</p></div>
      <div><span className="text-slate-400">CxC Clientes:</span> <p className="font-bold text-slate-700">{bolivianos(ccc.cuentasPorCobrar)} Bs.</p></div>
      <div><span className="text-slate-400">CxP Proveedores:</span> <p className="font-bold text-slate-700">{bolivianos(ccc.cuentasPorPagar)} Bs.</p></div>
      <div><span className="text-slate-400">Compras Período:</span> <p className="font-bold text-slate-700">{bolivianos(ccc.comprasTotales)} Bs.</p></div>
    </div>
  );
}

function CicloEfectivoCard({ ccc }: { ccc: DuPontYCCCResponse['ccc'] }) {
  const badgeClase = obtenerColorEstadoCCC(ccc.estadoDiagnostico);
  const diagnostico = obtenerDiagnosticoTexto(ccc.estadoDiagnostico);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-base font-bold text-slate-800">Ciclo de Conversión de Efectivo (CCC)</h3>
          <p className="text-xs text-slate-500">Tiempo en días que tarda el dinero invertido en fármacos en retornar a caja</p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`rounded-full border px-3 py-1 text-xs font-bold ${badgeClase}`}>
            {ccc.estadoDiagnostico}
          </span>
          <div className="text-right">
            <span className="text-xs text-slate-400 uppercase font-semibold">CCC Total</span>
            <p className="text-2xl font-black text-slate-800">{ccc.cccDias} Días</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded border border-blue-200 bg-blue-50/40 p-4">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-cobalt uppercase">Días Inventario (DIO)</span>
            <span className="text-xs font-mono font-bold text-cobalt">(+)</span>
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-800">{ccc.dioDias} Días</p>
          <p className="mt-2 text-xs font-mono text-slate-500">Inventario Promedio ÷ Costo Ventas × 365</p>
          <p className="mt-1 text-xs text-slate-600">Rotación de lotes en anaqueles bajo FEFO.</p>
        </div>

        <div className="rounded border border-amber-200 bg-amber-50/40 p-4">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-amber-700 uppercase">Días Cobro (DSO)</span>
            <span className="text-xs font-mono font-bold text-amber-700">(+)</span>
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-800">{ccc.dsoDias} Días</p>
          <p className="mt-2 text-xs font-mono text-slate-500">Cuentas por Cobrar ÷ Ventas × 365</p>
          <p className="mt-1 text-xs text-slate-600">Cobranza institucional y convenios corporativos.</p>
        </div>

        <div className="rounded border border-emerald-200 bg-emerald/5 p-4">
          <div className="flex justify-between items-center">
            <span className="text-xs font-bold text-emerald uppercase">Días Pago (DPO)</span>
            <span className="text-xs font-mono font-bold text-emerald">(−)</span>
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-800">{ccc.dpoDias} Días</p>
          <p className="mt-2 text-xs font-mono text-slate-500">Cuentas por Pagar ÷ Compras × 365</p>
          <p className="mt-1 text-xs text-slate-600">Plazo de crédito comercial otorgado por laboratorios.</p>
        </div>
      </div>

      <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700 border border-slate-200">
        <span className="font-bold text-slate-800">Diagnóstico Financiero: </span>
        {diagnostico}
      </div>

      <DetalleMetricasCCCStrip ccc={ccc} />
    </div>
  );
}

export function DuPontTab({ gestionId }: Props) {
  const [data, setData] = useState<DuPontYCCCResponse | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    setCargando(true);
    setError(null);
    obtenerDuPontYCCC({ gestionId })
      .then((res) => {
        if (!cancel) setData(res);
      })
      .catch((err: Error) => {
        if (!cancel) setError(err.message || 'Error al obtener análisis DuPont y CCC');
      })
      .finally(() => {
        if (!cancel) setCargando(false);
      });
    return () => {
      cancel = true;
    };
  }, [gestionId]);

  if (cargando) return <p className="py-8 text-center text-sm text-slate-500">Calculando descomposición DuPont y CCC...</p>;
  if (error) return <p className="py-8 text-center text-sm text-red-600">{error}</p>;
  if (!data) return <p className="py-8 text-center text-sm text-slate-500">Sin datos registrados para esta gestión.</p>;

  return (
    <div className="space-y-6">
      <ArbolDuPontCard data={data.dupont} />
      <CicloEfectivoCard ccc={data.ccc} />
    </div>
  );
}
