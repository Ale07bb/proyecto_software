import { useState } from 'react';
import {
  cerrarGestion,
  listarCuentas,
  listarGestiones,
  listarComprobantes,
  procesarEventosPendientes,
  type CuentaContable,
  type GestionContable,
  type ComprobanteContable,
} from '@/api/contabilidad';
import { textoError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Aviso, avisoOError, type MensajeAviso } from '@/components/Aviso';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { ComprobantesTab } from './contabilidad/ComprobantesTab';
import { EstadosFinancierosTab } from './contabilidad/EstadosFinancierosTab';
import { IndicadoresTab } from './contabilidad/IndicadoresTab';
import { LibrosTab } from './contabilidad/LibrosTab';
import { PlanCuentasTab } from './contabilidad/PlanCuentasTab';
import { PresupuestoTab } from './contabilidad/PresupuestoTab';
import { TributariaTab } from './contabilidad/TributariaTab';
import { PuntoEquilibrioTab } from './contabilidad/PuntoEquilibrioTab';
import { DuPontTab } from './contabilidad/DuPontTab';
import { BajasDepreciacionTab } from './contabilidad/BajasDepreciacionTab';

type Tab =
  | 'cuentas'
  | 'comprobantes'
  | 'libros'
  | 'estados'
  | 'presupuestos'
  | 'indicadores'
  | 'tributaria'
  | 'equilibrio'
  | 'dupont'
  | 'bajas';

interface HeaderProps {
  gestion?: GestionContable;
  puedeGestionar: boolean;
  alProcesar: () => void;
  alCerrarGestion: () => void;
}

function ContabilidadHeader({ gestion, puedeGestionar, alProcesar, alCerrarGestion }: HeaderProps) {
  const { t } = useIdioma();
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">{t('contabilidad.titulo')}</h2>
        <p className="text-xs text-slate-500">{t('contabilidad.subtitulo')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {gestion && (
          <div className="flex items-center gap-2 rounded bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
            <span>{t('contabilidad.gestion')}: {gestion.anio}</span>
            <span className={gestion.estado === 'ABIERTA' ? 'text-emerald' : 'text-red-600'}>({gestion.estado})</span>
          </div>
        )}
        {puedeGestionar && (
          <>
            <button type="button" onClick={alProcesar} className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
              {t('contabilidad.procesarPendientes')}
            </button>
            {gestion?.estado === 'ABIERTA' && (
              <button type="button" onClick={alCerrarGestion} className="rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100">
                {t('contabilidad.cerrarGestion')}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ContabilidadNav({ activa, alCambiar }: { activa: Tab; alCambiar: (t: Tab) => void }) {
  const { t } = useIdioma();
  const tabs: [Tab, string][] = [
    ['cuentas', t('contabilidad.tabPlanCuentas')],
    ['comprobantes', t('contabilidad.tabComprobantes')],
    ['libros', t('contabilidad.tabLibros')],
    ['estados', t('contabilidad.tabEstados')],
    ['presupuestos', t('contabilidad.tabPresupuesto')],
    ['indicadores', t('contabilidad.tabIndicadores')],
    ['tributaria', t('contabilidad.tabTributaria')],
    ['equilibrio', t('contabilidad.tabEquilibrio')],
    ['dupont', t('contabilidad.tabDuPont')],
    ['bajas', t('contabilidad.tabBajas')],
  ];
  return (
    <div className="border-b border-slate-200 overflow-x-auto scrollbar-thin">
      <nav aria-label="Secciones contables" className="flex items-center gap-1 whitespace-nowrap text-xs font-semibold pb-1">
        {tabs.map(([clave, etiqueta]) => (
          <button
            key={clave}
            type="button"
            onClick={() => alCambiar(clave)}
            className={`border-b-2 px-3 py-2 transition-colors shrink-0 ${
              activa === clave ? 'border-cobalt font-bold text-cobalt' : 'border-transparent text-slate-600 hover:text-slate-800'
            }`}
          >
            {etiqueta}
          </button>
        ))}
      </nav>
    </div>
  );
}

interface PanelsProps {
  tab: Tab;
  cuentas: CuentaContable[];
  comprobantes: ComprobanteContable[];
  gestionId: number;
  puedeGestionar: boolean;
  alRecargar: () => void;
}

const PANELES_MAP: Record<Tab, (p: PanelsProps, imp: CuentaContable[]) => React.ReactNode> = {
  cuentas: (p) => <PlanCuentasTab cuentas={p.cuentas} alActualizar={p.alRecargar} puedeGestionar={p.puedeGestionar} />,
  comprobantes: (p, imp) => (
    <ComprobantesTab
      comprobantes={p.comprobantes}
      cuentasImputables={imp}
      gestionId={p.gestionId}
      puedeGestionar={p.puedeGestionar}
      alActualizar={p.alRecargar}
    />
  ),
  libros: (p, imp) => <LibrosTab gestionId={p.gestionId} cuentasImputables={imp} />,
  estados: (p) => <EstadosFinancierosTab gestionId={p.gestionId} />,
  presupuestos: (p, imp) => <PresupuestoTab gestionId={p.gestionId} cuentasImputables={imp} puedeGestionar={p.puedeGestionar} />,
  indicadores: (p) => <IndicadoresTab gestionId={p.gestionId} />,
  tributaria: (p) => <TributariaTab gestionId={p.gestionId} />,
  equilibrio: () => <PuntoEquilibrioTab />,
  dupont: (p) => <DuPontTab gestionId={p.gestionId} />,
  bajas: () => <BajasDepreciacionTab />,
};

function ContabilidadPanels(p: PanelsProps) {
  const imputables = p.cuentas.filter((c) => c.imputable);
  const render = PANELES_MAP[p.tab];
  return <>{render(p, imputables)}</>;
}

const buscarGestionActiva = (list: GestionContable[] | null): GestionContable | undefined =>
  list?.find((g) => g.estado === 'ABIERTA') || list?.[0];

export function ContabilidadPage() {
  const { t } = useIdioma();
  const { tiene } = useAuth();
  const puedeGestionar = tiene('contabilidad:gestionar');
  const [tab, setTab] = useState<Tab>('cuentas');
  const [aviso, setAviso] = useState<MensajeAviso | null>(null);

  const { datos: gestiones, recargar: recargarG, error: errG } = useDatos(() => listarGestiones(), []);
  const gestionActiva = buscarGestionActiva(gestiones);
  const gestionId = gestionActiva?.id || 1;

  const { datos: cuentas, recargar: recargarC, error: errC } = useDatos(() => listarCuentas(), []);
  const { datos: comprobantes, recargar: recargarComp, error: errComp } = useDatos(
    () => listarComprobantes({ gestionId }),
    [gestionId],
  );

  const recargarTodo = () => { recargarG(); recargarC(); recargarComp(); };

  const cerrarG = async () => {
    if (!gestionActiva || !window.confirm(t('contabilidad.confirmarCierreGestion'))) return;
    try {
      await cerrarGestion(gestionActiva.id);
      setAviso({ tipo: 'ok', texto: t('contabilidad.gestionCerradaOk') });
      recargarTodo();
    } catch (err) {
      setAviso({ tipo: 'error', texto: textoError(err) });
    }
  };

  const procesarP = async () => {
    try {
      const res = await procesarEventosPendientes();
      setAviso({ tipo: 'ok', texto: `${t('contabilidad.eventosProcesados')}: ${res.procesados}` });
      recargarTodo();
    } catch (err) {
      setAviso({ tipo: 'error', texto: textoError(err) });
    }
  };

  return (
    <div className="space-y-6">
      <ContabilidadHeader gestion={gestionActiva} puedeGestionar={puedeGestionar} alProcesar={() => void procesarP()} alCerrarGestion={() => void cerrarG()} />
      <Aviso mensaje={avisoOError(aviso, errG || errC || errComp)} />
      <ContabilidadNav activa={tab} alCambiar={(tb) => { setTab(tb); setAviso(null); }} />
      <ContabilidadPanels
        tab={tab}
        cuentas={cuentas || []}
        comprobantes={comprobantes || []}
        gestionId={gestionId}
        puedeGestionar={puedeGestionar}
        alRecargar={recargarTodo}
      />
    </div>
  );
}
