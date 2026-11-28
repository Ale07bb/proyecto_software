import { useState, useMemo } from 'react';
import { fijarPrecio, listarPrecios, type PrecioMedicamento } from '@/api/compras';
import { textoError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Aviso, avisoOError, type MensajeAviso } from '@/components/Aviso';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { SearchToolbar } from '@/components/ui/SearchToolbar';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { PreciosFormulaHero } from './precios/PreciosFormulaHero';
import { PreciosTable } from './precios/PreciosTable';

function calcularMetricas(lista: PrecioMedicamento[]) {
  const conMargen = lista.filter((p) => p.margen !== null);
  const sumaMargen = conMargen.reduce((acc, p) => acc + (p.margen ?? 0), 0);
  const margenPromedio = conMargen.length > 0 ? (sumaMargen / conMargen.length) * 100 : 0;
  const bajoCostoCount = lista.filter((p) => p.bajoCosto).length;
  return { totalRegulados: lista.length, margenPromedio, bajoCostoCount };
}

export function PreciosPage() {
  const { t } = useIdioma();
  const { tiene } = useAuth();
  const puedeGestionar = tiene('compras:gestionar');
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  const [aviso, setAviso] = useState<MensajeAviso | null>(null);
  const precios = useDatos(() => listarPrecios(buscado || undefined), [buscado]);

  const metricas = useMemo(() => calcularMetricas(precios.datos ?? []), [precios.datos]);
  const lista = precios.datos ?? [];

  const guardar = async (medicamentoId: number, nuevo: number) => {
    try {
      await fijarPrecio(medicamentoId, nuevo);
      setAviso({ tipo: 'ok', texto: t('precios.guardado') });
      precios.recargar();
    } catch (e) {
      setAviso({ tipo: 'error', texto: textoError(e) });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        titulo={t('precios.titulo')}
        subtitulo="Gestión de precios de mostrador y márgenes comerciales"
        accion={!puedeGestionar ? <StatusBadge variante="info" texto="Solo Consulta" /> : undefined}
      />
      <PreciosFormulaHero {...metricas} />
      <SearchToolbar
        valor={texto}
        alCambiar={(v) => { setTexto(v); setBuscado(v.trim()); }}
        placeholder={t('precios.buscar')}
      />
      <Aviso mensaje={avisoOError(aviso, precios.error)} />
      {precios.cargando ? (
        <p role="status" className="py-6 text-center text-sm text-slate-500">{t('inicio.cargando')}</p>
      ) : (
        <PreciosTable precios={lista} puedeGestionar={puedeGestionar} alGuardar={guardar} />
      )}
    </div>
  );
}
