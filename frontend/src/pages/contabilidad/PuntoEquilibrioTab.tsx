import { useState, useMemo, useEffect } from 'react';
import { obtenerPuntoEquilibrio } from '@/api/contabilidad';
import { textoError } from '@/api/client';
import { bolivianos } from '@/utils/formato';

interface CategoriaMezcla {
  id: string;
  nombre: string;
  precioVenta: number;
  costoVariable: number;
  mixPorcentaje: number;
}

const CATEGORIAS_BASE: CategoriaMezcla[] = [
  { id: 'eticos', nombre: 'Éticos (Bajo Receta)', precioVenta: 85, costoVariable: 65, mixPorcentaje: 40 },
  { id: 'genericos', nombre: 'Genéricos Esenciales', precioVenta: 30, costoVariable: 12, mixPorcentaje: 25 },
  { id: 'otc', nombre: 'Venta Libre (OTC)', precioVenta: 45, costoVariable: 30, mixPorcentaje: 20 },
  { id: 'cuidado', nombre: 'Cuidado Personal y Dermocosmética', precioVenta: 95, costoVariable: 55, mixPorcentaje: 15 },
];

interface CalculosEquilibrio {
  cfTotal: number;
  mcp: number;
  precioPond: number;
  cvPond: number;
  peUnidades: number;
  peBs: number;
  lineas: (CategoriaMezcla & { peso: number; mcu: number; margenPct: number; unidadesEquilibrio: number; ventasEquilibrioBs: number })[];
  ahorroUnidades: number;
  ahorroBs: number;
}

function KpiCardsEquilibrio({ c }: { c: CalculosEquilibrio }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs text-slate-500 font-medium uppercase">Costos Fijos Totales (CF)</p>
        <p className="text-xl font-bold font-mono text-slate-800">{bolivianos(c.cfTotal)}</p>
        <p className="text-[11px] text-slate-400 mt-1">Alquiler, sueldos y servicios</p>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs text-slate-500 font-medium uppercase">Margen Ponderado (MCP)</p>
        <p className="text-xl font-bold font-mono text-cobalt">{bolivianos(c.mcp)} / u</p>
        <p className="text-[11px] text-slate-400 mt-1">Promedio ponderado s/ mezcla</p>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs text-slate-500 font-medium uppercase">Punto de Equilibrio (Q)</p>
        <p className="text-xl font-bold font-mono text-emerald">{c.peUnidades.toLocaleString()} u</p>
        <p className="text-[11px] text-slate-400 mt-1">Unidades mensuales mínimas</p>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs text-slate-500 font-medium uppercase">Punto de Equilibrio (Bs)</p>
        <p className="text-xl font-bold font-mono text-emerald">{bolivianos(c.peBs)}</p>
        <p className="text-[11px] text-slate-400 mt-1">Facturación mensual mínima</p>
      </div>
    </div>
  );
}

interface SlidersProps {
  alquiler: number;
  sueldos: number;
  servicios: number;
  seguros: number;
  onCambio: (tipo: 'alquiler' | 'sueldos' | 'servicios' | 'seguros', val: number) => void;
}

function SlidersCostosFijos({ alquiler, sueldos, servicios, seguros, onCambio }: SlidersProps) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <h4 className="font-bold text-slate-800 border-b pb-2">1. Costos Fijos Mensuales</h4>
      <div className="space-y-3 text-xs">
        <div>
          <div className="flex justify-between mb-1">
            <label htmlFor="pe-alquiler" className="font-medium text-slate-700">Alquiler de Sucursal:</label>
            <span className="font-mono font-bold">{bolivianos(alquiler)}</span>
          </div>
          <input id="pe-alquiler" type="range" min={0} max={35000} step={500} value={alquiler} onChange={(e) => onCambio('alquiler', Number(e.target.value))} className="w-full h-1.5 bg-slate-200 rounded appearance-none cursor-pointer" />
        </div>
        <div>
          <div className="flex justify-between mb-1">
            <label htmlFor="pe-sueldos" className="font-medium text-slate-700">Sueldos Farmacéuticos:</label>
            <span className="font-mono font-bold">{bolivianos(sueldos)}</span>
          </div>
          <input id="pe-sueldos" type="range" min={0} max={60000} step={1000} value={sueldos} onChange={(e) => onCambio('sueldos', Number(e.target.value))} className="w-full h-1.5 bg-slate-200 rounded appearance-none cursor-pointer" />
        </div>
        <div>
          <div className="flex justify-between mb-1">
            <label htmlFor="pe-servicios" className="font-medium text-slate-700">Servicios & Frío:</label>
            <span className="font-mono font-bold">{bolivianos(servicios)}</span>
          </div>
          <input id="pe-servicios" type="range" min={0} max={15000} step={200} value={servicios} onChange={(e) => onCambio('servicios', Number(e.target.value))} className="w-full h-1.5 bg-slate-200 rounded appearance-none cursor-pointer" />
        </div>
        <div>
          <div className="flex justify-between mb-1">
            <label htmlFor="pe-seguros" className="font-medium text-slate-700">Seguros & TI:</label>
            <span className="font-mono font-bold">{bolivianos(seguros)}</span>
          </div>
          <input id="pe-seguros" type="range" min={0} max={15000} step={200} value={seguros} onChange={(e) => onCambio('seguros', Number(e.target.value))} className="w-full h-1.5 bg-slate-200 rounded appearance-none cursor-pointer" />
        </div>
      </div>
    </div>
  );
}

function SensibilidadInsightBox({ ahorroUnidades, ahorroBs }: { ahorroUnidades: number; ahorroBs: number }) {
  return (
    <div className="rounded border border-emerald-200 bg-emerald-50/60 p-3 text-xs flex items-center gap-3">
      <span className="text-xl">💡</span>
      <div>
        <p className="font-bold text-emerald-900">Análisis de Sensibilidad de Margen:</p>
        <p className="text-emerald-800">
          Un incremento de +5% en la mezcla de <strong>Genéricos Esenciales</strong> reduce el punto de equilibrio en <strong>{ahorroUnidades} unidades</strong> (ahorro de <strong>{bolivianos(ahorroBs)}</strong> en facturación requerida).
        </p>
      </div>
    </div>
  );
}

function TablaMezclaMultiproducto({
  calculos,
  onActualizarMix,
}: {
  calculos: CalculosEquilibrio;
  onActualizarMix: (id: string, val: number) => void;
}) {
  return (
    <div className="lg:col-span-2 rounded-lg border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex justify-between items-center border-b pb-2">
        <h4 className="font-bold text-slate-800">2. Mezcla de Ventas Farmacéutica (Wi)</h4>
        <span className="text-xs text-slate-500 font-mono">Precio Ponderado: {bolivianos(calculos.precioPond)}</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 font-semibold text-slate-700">
            <tr>
              <th className="p-2">Línea Farmacéutica</th>
              <th className="p-2 text-right">Precio</th>
              <th className="p-2 text-right">C. Var.</th>
              <th className="p-2 text-right">Margen</th>
              <th className="p-2 w-32">Mezcla (Mix %)</th>
              <th className="p-2 text-right">Equilibrio (Q)</th>
              <th className="p-2 text-right">Monto (Bs)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {calculos.lineas.map((l) => (
              <tr key={l.id} className="hover:bg-slate-50">
                <td className="p-2 font-medium">{l.nombre}</td>
                <td className="p-2 text-right font-mono">{bolivianos(l.precioVenta)}</td>
                <td className="p-2 text-right font-mono text-slate-500">{bolivianos(l.costoVariable)}</td>
                <td className="p-2 text-right font-mono font-bold text-cobalt">{l.margenPct.toFixed(1)}%</td>
                <td className="p-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="range"
                      min={5}
                      max={80}
                      value={l.mixPorcentaje}
                      onChange={(e) => onActualizarMix(l.id, Number(e.target.value))}
                      className="w-20 h-1.5 bg-slate-200 rounded appearance-none cursor-pointer"
                    />
                    <span className="font-mono text-[11px] font-semibold w-7">{Math.round(l.peso * 100)}%</span>
                  </div>
                </td>
                <td className="p-2 text-right font-mono font-bold text-slate-800">{l.unidadesEquilibrio.toLocaleString()} u</td>
                <td className="p-2 text-right font-mono text-emerald">{bolivianos(l.ventasEquilibrioBs)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SensibilidadInsightBox ahorroUnidades={calculos.ahorroUnidades} ahorroBs={calculos.ahorroBs} />
    </div>
  );
}

function GraficoEquilibrioSvg({ c }: { c: CalculosEquilibrio }) {
  const svgW = 600;
  const svgH = 260;
  const maxQ = Math.max(100, c.peUnidades * 2);
  const maxBs = Math.max(1000, c.peBs * 1.6);
  const scaleX = (q: number) => 50 + (q / maxQ) * (svgW - 70);
  const scaleY = (bs: number) => svgH - 30 - (bs / maxBs) * (svgH - 50);

  const peX = scaleX(c.peUnidades);
  const peY = scaleY(c.peBs);
  const cfY = scaleY(c.cfTotal);
  const ctEnd = scaleY(c.cfTotal + c.cvPond * maxQ);
  const itEnd = scaleY(c.precioPond * maxQ);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm space-y-3">
      <div className="flex justify-between items-center border-b pb-2">
        <div>
          <h4 className="font-bold text-slate-800">Curvas de Costos Totales vs Ingresos (Break-Even Chart)</h4>
          <p className="text-xs text-slate-500">Visualización interactiva de Costos Fijos, Costos Totales e Ingresos Totales.</p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium">
          <span className="inline-flex items-center gap-1"><span className="w-3 h-0.5 bg-slate-400"></span> Costos Fijos</span>
          <span className="inline-flex items-center gap-1"><span className="w-3 h-0.5 bg-red-500"></span> Costos Totales</span>
          <span className="inline-flex items-center gap-1"><span className="w-3 h-0.5 bg-emerald"></span> Ingresos Totales</span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full max-h-72 select-none">
          <line x1="50" y1="20" x2="50" y2={svgH - 30} stroke="#94a3b8" strokeWidth="1" />
          <line x1="50" y1={svgH - 30} x2={svgW - 20} y2={svgH - 30} stroke="#94a3b8" strokeWidth="1" />
          <text x="15" y="30" fontSize="10" fill="#64748b">Bs</text>
          <text x={svgW - 30} y={svgH - 10} fontSize="10" fill="#64748b" textAnchor="end">Q (Unidades)</text>

          <line x1="50" y1={cfY} x2={svgW - 20} y2={cfY} stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4 4" />
          <text x="55" y={cfY - 5} fontSize="9" fill="#64748b">CF: {bolivianos(c.cfTotal)}</text>

          <line x1="50" y1={cfY} x2={scaleX(maxQ)} y2={ctEnd} stroke="#ef4444" strokeWidth="2" />
          <line x1="50" y1={scaleY(0)} x2={scaleX(maxQ)} y2={itEnd} stroke="#059669" strokeWidth="2.5" />

          <line x1={peX} y1={scaleY(0)} x2={peX} y2={peY} stroke="#0284c7" strokeWidth="1" strokeDasharray="3 3" />
          <line x1="50" y1={peY} x2={peX} y2={peY} stroke="#0284c7" strokeWidth="1" strokeDasharray="3 3" />

          <circle cx={peX} cy={peY} r="6" fill="#0284c7" stroke="#ffffff" strokeWidth="2" />

          <rect x={Math.min(svgW - 170, peX + 10)} y={Math.max(25, peY - 45)} width="150" height="40" rx="4" fill="#0f172a" opacity="0.9" />
          <text x={Math.min(svgW - 170, peX + 10) + 8} y={Math.max(25, peY - 45) + 16} fontSize="10" fill="#38bdf8" fontWeight="bold">Punto de Equilibrio:</text>
          <text x={Math.min(svgW - 170, peX + 10) + 8} y={Math.max(25, peY - 45) + 30} fontSize="10" fill="#ffffff">{c.peUnidades} u · {bolivianos(c.peBs)}</text>
        </svg>
      </div>
    </div>
  );
}

function calcularEquilibrioState(cfTotal: number, categorias: CategoriaMezcla[]): CalculosEquilibrio {
  const sumaMix = categorias.reduce((acc, c) => acc + c.mixPorcentaje, 0) || 1;
  let mcpAcum = 0;
  let pPondAcum = 0;
  let cvPondAcum = 0;

  const lineas = categorias.map((c) => {
    const peso = c.mixPorcentaje / sumaMix;
    const mcu = c.precioVenta - c.costoVariable;
    const margenPct = (mcu / c.precioVenta) * 100;
    mcpAcum += mcu * peso;
    pPondAcum += c.precioVenta * peso;
    cvPondAcum += c.costoVariable * peso;
    return { ...c, peso, mcu, margenPct, unidadesEquilibrio: 0, ventasEquilibrioBs: 0 };
  });

  const mcp = Math.round(mcpAcum * 100) / 100 || 1;
  const precioPond = Math.round(pPondAcum * 100) / 100;
  const cvPond = Math.round(cvPondAcum * 100) / 100;
  const peUnidades = Math.ceil(cfTotal / mcp);
  const peBs = Math.round(peUnidades * precioPond * 100) / 100;

  for (const l of lineas) {
    l.unidadesEquilibrio = Math.round(peUnidades * l.peso);
    l.ventasEquilibrioBs = Math.round(l.unidadesEquilibrio * l.precioVenta * 100) / 100;
  }

  const peOptimizado = Math.ceil(cfTotal / (mcp * 1.05));
  const ahorroUnidades = peUnidades - peOptimizado;
  const ahorroBs = Math.round(ahorroUnidades * precioPond * 100) / 100;

  return { cfTotal, mcp, precioPond, cvPond, peUnidades, peBs, lineas, ahorroUnidades, ahorroBs };
}

export function PuntoEquilibrioTab() {
  const [alquiler, setAlquiler] = useState(12000);
  const [sueldos, setSueldos] = useState(24000);
  const [servicios, setServicios] = useState(4500);
  const [seguros, setSeguros] = useState(3500);
  const [categorias, setCategorias] = useState<CategoriaMezcla[]>(CATEGORIAS_BASE);
  const [avisoRed, setAvisoRed] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    obtenerPuntoEquilibrio().then((res) => {
      if (!activo || !res?.costosFijosDetalle) return;
      setAlquiler(res.costosFijosDetalle.alquiler);
      setSueldos(res.costosFijosDetalle.sueldos);
      setServicios(res.costosFijosDetalle.servicios);
      setSeguros(res.costosFijosDetalle.segurosSoftware);
    }).catch((err: unknown) => {
      if (activo) {
        setAvisoRed(`Datos de red no disponibles (${textoError(err)}). Se presentan valores base de referencia.`);
      }
    });
    return () => { activo = false; };
  }, []);

  const actualizarMix = (id: string, nuevoMix: number) => {
    setCategorias((prev) => prev.map((c) => (c.id === id ? { ...c, mixPorcentaje: nuevoMix } : c)));
  };

  const handleCambioCF = (tipo: 'alquiler' | 'sueldos' | 'servicios' | 'seguros', val: number) => {
    if (tipo === 'alquiler') setAlquiler(val);
    else if (tipo === 'sueldos') setSueldos(val);
    else if (tipo === 'servicios') setServicios(val);
    else setSeguros(val);
  };

  const calculos = useMemo(() => {
    const cfTotal = alquiler + sueldos + servicios + seguros;
    return calcularEquilibrioState(cfTotal, categorias);
  }, [alquiler, sueldos, servicios, seguros, categorias]);

  return (
    <div className="space-y-6">
      {avisoRed && (
        <div role="status" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800">
          ⚠️ {avisoRed}
        </div>
      )}
      <KpiCardsEquilibrio c={calculos} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <SlidersCostosFijos alquiler={alquiler} sueldos={sueldos} servicios={servicios} seguros={seguros} onCambio={handleCambioCF} />
        <TablaMezclaMultiproducto calculos={calculos} onActualizarMix={actualizarMix} />
      </div>
      <GraficoEquilibrioSvg c={calculos} />
    </div>
  );
}
