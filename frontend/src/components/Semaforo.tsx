import type { ColorSemaforo } from '@/api/inventario';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { StatusBadge, type VarianteBadge } from './ui/StatusBadge';

const MAPA: Record<ColorSemaforo, VarianteBadge> = {
  VERDE: 'optimo',
  AMARILLO: 'preventivo',
  ROJO: 'critico',
  VENCIDO: 'vencido',
};

/** Semáforo de vencimiento (RF-05) con Triple Codificación WCAG 2.1 AA (símbolo + color + texto). */
export function Semaforo({ color, dias }: { color: ColorSemaforo; dias?: number }) {
  const { t } = useIdioma();
  const etiqueta = t(`semaforo.${color}` as 'semaforo.VENCIDO');
  const sub = dias !== undefined && color !== 'VENCIDO' ? `${dias} d` : undefined;

  return <StatusBadge variante={MAPA[color]} texto={etiqueta} subtexto={sub} />;
}
