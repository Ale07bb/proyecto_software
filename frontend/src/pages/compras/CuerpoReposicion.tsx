import type { Sugerencia } from '@/api/compras';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { ReposicionBarraInversion } from './ReposicionBarraInversion';
import { TablaSugerencias, type Ajuste } from './TablaSugerencias';

interface Props {
  lista: Sugerencia[];
  cargando: boolean;
  excluidos: ReadonlySet<number>;
  ajustes: Readonly<Record<number, Ajuste>>;
  puedeGestionar: boolean;
  alIncluir: (medicamentoId: number, incluir: boolean) => void;
  alAjustar: (medicamentoId: number, cambios: Ajuste) => void;
  alGenerar: () => void;
}

export function CuerpoReposicion({
  lista,
  cargando,
  puedeGestionar,
  alGenerar,
  excluidos,
  ajustes,
  alIncluir,
  alAjustar,
}: Props) {
  const { t } = useIdioma();
  if (cargando) return <p className="py-4 text-sm text-slate-500">{t('inicio.cargando')}</p>;
  if (lista.length === 0) return <p className="py-4 text-sm text-slate-600">{t('reposicion.vacia')}</p>;

  return (
    <div className="space-y-4">
      <TablaSugerencias
        sugerencias={lista}
        excluidos={excluidos}
        ajustes={ajustes}
        puedeGestionar={puedeGestionar}
        alIncluir={alIncluir}
        alAjustar={alAjustar}
      />
      <ReposicionBarraInversion
        sugerencias={lista}
        excluidos={excluidos}
        ajustes={ajustes}
        puedeGestionar={puedeGestionar}
        onGenerar={alGenerar}
        textoBoton={t('reposicion.generar')}
      />
    </div>
  );
}
