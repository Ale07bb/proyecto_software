import type { ReactNode } from 'react';

export type VarianteBadge = 'optimo' | 'preventivo' | 'critico' | 'vencido' | 'info' | 'neutro';

interface Props {
  variante?: VarianteBadge;
  estado?: string;
  texto: string;
  simbolo?: string;
  subtexto?: string;
  children?: ReactNode;
}

const ESTILOS: Record<VarianteBadge, { fondo: string; borde: string; texto: string; marca: string }> = {
  optimo: { fondo: 'bg-[#ECFDF5]', borde: 'border-[#059669]', texto: 'text-[#065F46]', marca: '✔' },
  preventivo: { fondo: 'bg-[#FFFBEB]', borde: 'border-[#D97706]', texto: 'text-[#92400E]', marca: '●' },
  critico: { fondo: 'bg-[#FEF2F2]', borde: 'border-[#DC2626]', texto: 'text-[#991B1B]', marca: '▲' },
  vencido: { fondo: 'bg-[#1E293B]', borde: 'border-[#0F172A]', texto: 'text-white', marca: '✖' },
  info: { fondo: 'bg-[#EFF6FF]', borde: 'border-[#2563EB]', texto: 'text-[#1E40AF]', marca: 'ℹ' },
  neutro: { fondo: 'bg-[#F1F5F9]', borde: 'border-[#CBD5E1]', texto: 'text-[#334155]', marca: '•' },
};

const MAPA_ESTADOS: Record<string, VarianteBadge> = {
  ACTIVO: 'optimo', EXITO: 'optimo', AUTORIZADO: 'optimo', COMPLETADA: 'optimo', VALIDA: 'optimo', ALTA: 'optimo',
  PREVENTIVO: 'preventivo', REORDEN: 'preventivo', ALERTA: 'preventivo', PARCIAL: 'preventivo',
  CRITICA: 'critico', CRITICO: 'critico', PELIGRO: 'critico', DENEGADO: 'critico', INACTIVO: 'critico', BAJA: 'critico', ANULADA: 'critico',
  VENCIDO: 'vencido', BLOQUEADO: 'vencido', CUARENTENA: 'vencido',
  INFO: 'info', ENVIADO: 'info', MEDIA: 'info',
};

function resolverVariante(variante?: VarianteBadge, estado?: string): VarianteBadge {
  if (variante) return variante;
  if (!estado) return 'neutro';
  return MAPA_ESTADOS[estado.toUpperCase()] ?? 'neutro';
}

export function StatusBadge({ variante, estado, texto, simbolo, subtexto, children }: Props) {
  const v = resolverVariante(variante, estado);
  const conf = ESTILOS[v];
  const marcaFinal = simbolo ?? conf.marca;

  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${conf.fondo} ${conf.borde} ${conf.texto} shadow-sm`}
    >
      <span className="font-bold shrink-0 text-[11px] glyph-text" style={{ fontVariantEmoji: 'text' }}>{marcaFinal}</span>
      <span>{texto}</span>
      {subtexto && <span className="font-normal opacity-85">· {subtexto}</span>}
      {children}
    </span>
  );
}
