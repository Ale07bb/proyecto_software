import { useState } from 'react';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { useDatos } from '@/hooks/useDatos';
import { apiRespaldos, type RespaldoItem } from '@/api/respaldos';
import { Aviso, type MensajeAviso } from '@/components/Aviso';
import { TablaRespaldos } from './respaldos/TablaRespaldos';

export function RespaldosPage() {
  const { t } = useIdioma();
  const [generando, setGenerando] = useState(false);
  const [mensaje, setMensaje] = useState<MensajeAviso | null>(null);

  const { datos: lista, recargar, cargando } = useDatos(() => apiRespaldos.listar(), []);

  const generar = async () => {
    setGenerando(true);
    setMensaje(null);
    try {
      const nuevo = await apiRespaldos.generar('COMPLETO');
      setMensaje({ tipo: 'ok', texto: `Respaldo "${nuevo.archivo}" generado con éxito.` });
      recargar();
    } finally {
      setGenerando(false);
    }
  };

  const restaurar = async (id: number) => {
    setMensaje(null);
    const res = await apiRespaldos.restaurar(id);
    setMensaje({ tipo: 'ok', texto: res.mensaje });
    recargar();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('resp.titulo')}</h1>
          <p className="text-sm text-slate-600">{t('resp.subtitulo')}</p>
        </div>
        <button
          type="button"
          disabled={generando}
          onClick={() => void generar()}
          className="rounded bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {generando ? t('comun.cargando') : t('resp.generar')}
        </button>
      </div>

      <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
        {t('resp.retencionAviso')}
      </div>
      <Aviso mensaje={mensaje} />

      <div className="space-y-3">
        <TablaRespaldos
          lista={(lista as RespaldoItem[]) ?? []}
          cargando={cargando}
          onRestaurar={restaurar}
        />
      </div>
    </div>
  );
}
