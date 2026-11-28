import React from 'react';
import { CheckCircle2, Clock, FileText, Package, PackageCheck, Truck } from 'lucide-react';
import type { Transferencia } from '@/api/inventario';
import { useAuth } from '@/auth/AuthProvider';
import { useIdioma } from '@/i18n/IdiomaProvider';

export type Paso = 'aprobar' | 'despachar' | 'recibir';

interface FilaProps {
  tr: Transferencia;
  puede: (permiso: string) => boolean;
  alAvanzar: (t: Transferencia, paso: Paso) => void;
  alVerGuia: (t: Transferencia) => void;
}

interface AccionProps {
  tr: Transferencia;
  puede: (permiso: string) => boolean;
  esDestino: boolean;
  alAvanzar: (t: Transferencia, paso: Paso) => void;
}

function AccionSolicitada({ tr, puede, alAvanzar }: Omit<AccionProps, 'esDestino'>) {
  const { t } = useIdioma();
  if (puede('transferencias:aprobar')) {
    return (
      <button
        type="button"
        title="Aprobar solicitud de transferencia central"
        className="inline-flex items-center gap-1.5 rounded-lg bg-cobalt px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-cobalt/90 transition-colors focus:outline-none focus:ring-2 focus:ring-cobalt"
        onClick={() => alAvanzar(tr, 'aprobar')}
      >
        <CheckCircle2 className="h-3.5 w-3.5 text-white" aria-hidden="true" />
        <span>{t('transf.aprobar')}</span>
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
      <Clock className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
      {t('transf.esperandoAprobacion')}
    </span>
  );
}

function AccionAprobada({ tr, puede, esDestino, alAvanzar }: AccionProps) {
  const { t } = useIdioma();
  if (!esDestino && puede('transferencias:despachar')) {
    return (
      <button
        type="button"
        title="Despacho con asignación FEFO automática y emisión de Guía de Remisión"
        className="inline-flex items-center gap-1.5 rounded-lg bg-primary-orange px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-orange-600 transition-colors focus:outline-none focus:ring-2 focus:ring-primary-orange"
        onClick={() => alAvanzar(tr, 'despachar')}
      >
        <Truck className="h-3.5 w-3.5 text-white" aria-hidden="true" />
        <span>{t('transf.despachar')}</span>
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800">
      <Package className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
      {t('transf.esperandoDespacho')} {tr.origenNombre}
    </span>
  );
}

function AccionDespachada({ tr, puede, alAvanzar }: Omit<AccionProps, 'esDestino'>) {
  const { t } = useIdioma();
  if (puede('transferencias:recibir')) {
    return (
      <button
        type="button"
        title="Confirmar recepción e ingresar medicamentos al inventario local"
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#047857] transition-colors focus:outline-none focus:ring-2 focus:ring-[#059669]"
        onClick={() => alAvanzar(tr, 'recibir')}
      >
        <PackageCheck className="h-3.5 w-3.5 text-white" aria-hidden="true" />
        <span>{t('transf.recibir')}</span>
      </button>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-800">
      <Truck className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
      {t('transf.enTransitoA')} {tr.destinoNombre}
    </span>
  );
}

function AccionPaso({ tr, puede, esDestino, alAvanzar }: AccionProps) {
  const { t } = useIdioma();
  if (tr.estado === 'SOLICITADA') return <AccionSolicitada tr={tr} puede={puede} alAvanzar={alAvanzar} />;
  if (tr.estado === 'APROBADA') return <AccionAprobada tr={tr} puede={puede} esDestino={esDestino} alAvanzar={alAvanzar} />;
  if (tr.estado === 'DESPACHADA') return <AccionDespachada tr={tr} puede={puede} alAvanzar={alAvanzar} />;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
      <span className="glyph-text font-bold text-emerald">✔</span>
      {t('transf.recibida')}
    </span>
  );
}

export function FilaTransferencia({ tr, puede, alAvanzar, alVerGuia }: FilaProps) {
  const { t } = useIdioma();
  const { usuario } = useAuth();
  const esAdmin = usuario?.rol === 'ADMINISTRADOR';
  const esDestino = Boolean(usuario?.sucursalId && usuario.sucursalId === tr.destinoId && !esAdmin);

  return (
    <tr className="border-t border-slate-200">
      <td className="py-3.5 pr-3 font-mono text-xs tabular-nums text-slate-500">#{tr.id}</td>
      <td className="pr-3 font-medium text-slate-900">
        <div>{tr.origenNombre} → {tr.destinoNombre}</div>
        <div className="text-[11px] text-slate-500 tabular-nums">
          {new Date(tr.fechaSolicitud).toLocaleDateString()}
        </div>
      </td>
      <td className="pr-3 text-sm text-slate-700">{tr.items.map((i) => `${i.medicamentoNombre} × ${i.cantidad}`).join(', ')}</td>
      <td className="pr-3">
        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">
          {t(`transf.estado.${tr.estado}` as 'transf.estado.SOLICITADA')}
        </span>
      </td>
      <td className="space-x-2 whitespace-nowrap text-right">
        <AccionPaso tr={tr} puede={puede} esDestino={esDestino} alAvanzar={alAvanzar} />
        {tr.guiaRemision && (
          <button
            type="button"
            title="Consultar Guía de Remisión oficial firmada con HMAC-SHA256"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
            onClick={() => alVerGuia(tr)}
          >
            <FileText className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>{t('transf.guia')}</span>
          </button>
        )}
      </td>
    </tr>
  );
}
