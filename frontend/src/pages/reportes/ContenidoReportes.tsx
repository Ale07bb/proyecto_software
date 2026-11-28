import type { TabReporte } from './BarraPestanasReportes';
import { TablaVentas } from './TablaVentas';
import { TablaRotacion } from './TablaRotacion';
import { TablaFiscal } from './TablaFiscal';
import type { ResumenFiscal, ReporteVentaItem, ReporteRotacionItem } from '@/api/reportes';

interface Props {
  tab: TabReporte;
  ventas: ReporteVentaItem[];
  rotacion: ReporteRotacionItem[];
  fiscal: ResumenFiscal | null;
}

export function ContenidoReportes({ tab, ventas, rotacion, fiscal }: Props) {
  if (tab === 'ventas') {
    return <TablaVentas items={ventas} />;
  }
  if (tab === 'rotacion') {
    return <TablaRotacion items={rotacion} />;
  }
  return <TablaFiscal fiscal={fiscal} />;
}
