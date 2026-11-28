import { useState } from 'react';
import { atenderAlerta, generarAlertas, listarAlertas } from '@/api/inventario';
import { textoError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Aviso, avisoOError, type MensajeAviso } from '@/components/Aviso';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { AlertasCard } from './alertas/AlertasCard';
import { AlertasResumenKpis } from './alertas/AlertasResumenKpis';

/** Alertas de vencimiento y stock bajo (RF-05, RF-06). */
export function AlertasPage() {
  const { t } = useIdioma();
  const { tiene } = useAuth();
  const puede = tiene('inventario:registrar');
  const alertas = useDatos(() => listarAlertas('ABIERTA'), []);
  const [aviso, setAviso] = useState<MensajeAviso | null>(null);

  const ejecutar = async (accion: () => Promise<string | void>) => {
    try {
      const res = await accion();
      setAviso(res ? { tipo: 'ok', texto: res } : null);
      alertas.recargar();
    } catch (e) {
      setAviso({ tipo: 'error', texto: textoError(e) });
    }
  };

  const revisar = () => ejecutar(async () => {
    const r = await generarAlertas();
    return `${t('alertas.resultado')}: +${r.creadas} / ✔${r.resueltas} / ${r.bloqueados} ${t('semaforo.VENCIDO').toLowerCase()}`;
  });

  const atender = (id: number) => ejecutar(async () => {
    await atenderAlerta(id);
  });

  const btn = puede ? (
    <button
      type="button"
      className="inline-flex h-11 items-center justify-center rounded-lg bg-primary-orange px-5 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-orange"
      onClick={() => void revisar()}
    >
      {t('alertas.generar')}
    </button>
  ) : undefined;

  return (
    <div className="space-y-4">
      <PageHeader titulo={t('alertas.titulo')} subtitulo="Control de stock crítico y vencimiento FEFO" accion={btn} />
      <AlertasResumenKpis alertas={alertas.datos ?? []} />
      <Aviso mensaje={avisoOError(aviso, alertas.error)} />
      {alertas.cargando && <p>{t('inicio.cargando')}</p>}
      {alertas.datos?.length === 0 && <EmptyState titulo={t('alertas.vacia')} descripcion="Sin alertas pendientes." />}
      <ul className="space-y-2">
        {(alertas.datos ?? []).map((a) => (
          <AlertasCard key={a.id} alerta={a} puedeAtender={puede} alAtender={() => void atender(a.id)} />
        ))}
      </ul>
    </div>
  );
}
