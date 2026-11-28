import { useState } from 'react';
import { listarOrdenes, type EstadoOrden } from '@/api/compras';
import { useAuth } from '@/auth/AuthProvider';
import { Aviso, avisoOError, type MensajeAviso } from '@/components/Aviso';
import { PageHeader } from '@/components/ui/PageHeader';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { OrdenesTable } from './compras/OrdenesTable';
import { OrdenForm } from './compras/OrdenForm';

const ESTADOS: EstadoOrden[] = ['PENDIENTE', 'PARCIAL', 'RECIBIDA', 'CANCELADA'];

export function OrdenesPage() {
  const { t } = useIdioma();
  const { usuario, tiene } = useAuth();
  const [estado, setEstado] = useState<EstadoOrden | ''>('');
  const [creando, setCreando] = useState(false);
  const [aviso, setAviso] = useState<MensajeAviso | null>(null);
  const ordenes = useDatos(() => listarOrdenes(estado || undefined), [estado]);

  const terminar = (m: MensajeAviso) => {
    setAviso(m);
    if (m.tipo === 'ok') {
      setCreando(false);
      ordenes.recargar();
    }
  };

  const btn = tiene('compras:gestionar') ? (
    <button
      type="button"
      className="inline-flex h-11 items-center justify-center rounded-lg bg-primary-orange px-5 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-orange"
      onClick={() => setCreando(true)}
    >
      {t('compras.nueva')}
    </button>
  ) : undefined;

  return (
    <div className="space-y-4">
      <PageHeader titulo={t('compras.titulo')} subtitulo="Gestión de adquisiciones y recepción de mercadería" accion={btn} />
      <div className="flex items-center gap-3 rounded-lg border border-border-clean bg-surface p-3">
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <span>{t('comun.estado')}</span>
          <select
            value={estado}
            onChange={(e) => setEstado(e.target.value as EstadoOrden | '')}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm focus:border-cobalt focus:outline-none"
          >
            <option value="">{t('compras.todas')}</option>
            {ESTADOS.map((e) => (
              <option key={e} value={e}>
                {t(`compras.estado.${e}` as 'compras.estado.PENDIENTE')}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Aviso mensaje={avisoOError(aviso, ordenes.error)} />
      {creando && (
        <OrdenForm
          sucursalInicial={usuario?.sucursalId ?? 0}
          alTerminar={terminar}
          alCancelar={() => setCreando(false)}
        />
      )}
      {ordenes.cargando ? <p>{t('inicio.cargando')}</p> : <OrdenesTable ordenes={ordenes.datos ?? []} alCambiar={terminar} />}
    </div>
  );
}
