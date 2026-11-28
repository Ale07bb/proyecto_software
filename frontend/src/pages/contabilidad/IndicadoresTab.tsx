import { useEffect, useState } from 'react';
import { obtenerIndicadores, type IndicadoresFinancieros } from '@/api/contabilidad';
import { textoError } from '@/api/client';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos, porcentaje } from '@/utils/formato';

interface TarjetaRatioProps {
  titulo: string;
  valor: string;
  formula: string;
  meta: string;
  colorBorde: string;
}

function TarjetaRatio({ titulo, valor, formula, meta, colorBorde }: TarjetaRatioProps) {
  return (
    <div className={`rounded border-l-4 ${colorBorde} border-y border-r border-slate-200 bg-white p-5 shadow-sm`}>
      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">{titulo}</h4>
      <p className="mt-2 text-2xl font-extrabold text-slate-800">{valor}</p>
      <div className="mt-3 border-t border-slate-100 pt-2 text-xs text-slate-500">
        <p className="italic">{formula}</p>
        <p className="mt-1 font-medium text-slate-700">{meta}</p>
      </div>
    </div>
  );
}

type TFn = ReturnType<typeof useIdioma>['t'];

const ratiosOperativos = (ind: IndicadoresFinancieros | null, t: TFn): TarjetaRatioProps[] => [
  {
    titulo: t('contabilidad.liquidezCorriente'),
    valor: ind?.liquidezCorriente !== null && ind?.liquidezCorriente !== undefined ? `${bolivianos(ind.liquidezCorriente)}x` : '—',
    formula: 'Activo Corriente ÷ Pasivo Corriente',
    meta: 'Óptimo: > 1.5x',
    colorBorde: 'border-blue-600',
  },
  {
    titulo: t('contabilidad.capitalTrabajo'),
    valor: `${bolivianos(ind?.capitalDeTrabajo ?? 0)} Bs.`,
    formula: 'Activo Corriente − Pasivo Corriente',
    meta: 'Positivo y suficiente para operar',
    colorBorde: 'border-emerald',
  },
  {
    titulo: t('contabilidad.margenNeto'),
    valor: porcentaje(ind?.margenNeto ?? null),
    formula: 'Utilidad Neta ÷ Ventas Netas',
    meta: 'Objetivo farmacéutico: > 15 %',
    colorBorde: 'border-amber-500',
  },
];

const ratiosEstructurales = (ind: IndicadoresFinancieros | null, t: TFn): TarjetaRatioProps[] => [
  {
    titulo: t('contabilidad.endeudamiento'),
    valor: porcentaje(ind?.endeudamientoTotal ?? null),
    formula: 'Pasivo Total ÷ Activo Total',
    meta: 'Límite prudencial: < 50 %',
    colorBorde: 'border-slate-700',
  },
  {
    titulo: t('contabilidad.roe'),
    valor: porcentaje(ind?.roe ?? null),
    formula: 'Utilidad Neta ÷ Patrimonio',
    meta: 'Rentabilidad s/ fondos propios',
    colorBorde: 'border-purple-600',
  },
  {
    titulo: t('contabilidad.roa'),
    valor: porcentaje(ind?.roa ?? null),
    formula: 'Utilidad Neta ÷ Activo Total',
    meta: 'Eficiencia en uso de activos',
    colorBorde: 'border-teal-600',
  },
];

export function IndicadoresTab({ gestionId }: { gestionId: number }) {
  const { t } = useIdioma();
  const [indicadores, setIndicadores] = useState<IndicadoresFinancieros | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    setCargando(true);
    setError(null);
    obtenerIndicadores({ gestionId })
      .then((res) => {
        if (!cancel) setIndicadores(res);
      })
      .catch((err: unknown) => {
        if (!cancel) setError(textoError(err));
      })
      .finally(() => {
        if (!cancel) setCargando(false);
      });
    return () => {
      cancel = true;
    };
  }, [gestionId]);

  if (cargando) return <p className="py-8 text-center text-sm text-slate-500">{t('comun.cargando')}</p>;
  if (error) return <p role="alert" className="py-8 text-center text-sm font-medium text-red-600">{error}</p>;

  const todos = [...ratiosOperativos(indicadores, t), ...ratiosEstructurales(indicadores, t)];
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {todos.map((r) => (
        <TarjetaRatio key={r.titulo} {...r} />
      ))}
    </div>
  );
}
