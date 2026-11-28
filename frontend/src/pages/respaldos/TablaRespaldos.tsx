import { useIdioma } from '@/i18n/IdiomaProvider';
import type { RespaldoItem } from '@/api/respaldos';

const formatoTamanio = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

interface Props {
  lista: RespaldoItem[];
  cargando: boolean;
  onRestaurar: (id: number) => Promise<void>;
}

export function TablaRespaldos({ lista, cargando, onRestaurar }: Props) {
  const { t } = useIdioma();

  if (cargando) {
    return <p role="status" className="py-4 text-center text-sm text-slate-500">{t('comun.cargando')}</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-left text-sm text-slate-800">
        <thead className="bg-slate-100 text-xs font-semibold uppercase text-slate-700">
          <tr>
            <th className="px-4 py-3">{t('resp.archivo')}</th>
            <th className="px-4 py-3 text-right">{t('resp.tamanio')}</th>
            <th className="px-4 py-3">Checksum SHA-256</th>
            <th className="px-4 py-3">{t('resp.fecha')}</th>
            <th className="px-4 py-3">{t('resp.expira')}</th>
            <th className="px-4 py-3 text-center">Estado</th>
            <th className="px-4 py-3 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {lista.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-mono text-xs font-semibold">{r.archivo}</td>
              <td className="px-4 py-3 text-right font-mono text-xs">{formatoTamanio(r.tamanioBytes)}</td>
              <td className="px-4 py-3 font-mono text-xs text-slate-500" title={r.checksum ?? ''}>
                {r.checksum ? `${r.checksum.slice(0, 16)}...` : 'N/D'}
              </td>
              <td className="px-4 py-3 text-xs">{r.fechaCreacion.slice(0, 16).replace('T', ' ')}</td>
              <td className="px-4 py-3 text-xs text-slate-500">{r.expiraEn ? r.expiraEn.slice(0, 10) : '30 días'}</td>
              <td className="px-4 py-3 text-center">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  <span>✔</span>
                  <span>{r.estado}</span>
                </span>
              </td>
              <td className="px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={() => void onRestaurar(r.id)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {t('resp.restaurar')}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
