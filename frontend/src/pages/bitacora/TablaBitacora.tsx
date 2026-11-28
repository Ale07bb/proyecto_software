import type { PaginaBitacora, RegistroBitacora } from '@/api/administracion';
import { useIdioma } from '@/i18n/IdiomaProvider';

const COLUMNAS = ['bitacora.fecha', 'bitacora.usuario', 'bitacora.accion', 'bitacora.entidad', 'bitacora.resultado', 'bitacora.detalle'] as const;

function Fila({ r, formato }: { r: RegistroBitacora; formato: Intl.DateTimeFormat }) {
  return (
    <tr className="border-t align-top">
      <td className="whitespace-nowrap px-3 py-2">{formato.format(new Date(r.fechaHora))}</td>
      <td className="px-3 py-2">{r.usuarioNombre ?? '—'}</td>
      <td className="px-3 py-2 font-mono text-xs">{r.accion}</td>
      <td className="px-3 py-2">{r.entidad}{r.entidadId ? ` #${r.entidadId}` : ''}</td>
      <td className={`px-3 py-2 font-medium ${r.resultado === 'OK' ? 'text-emerald' : 'text-red-700'}`}>{r.resultado}</td>
      <td className="max-w-xs break-words px-3 py-2 font-mono text-xs">{r.detalle ? JSON.stringify(r.detalle) : ''}</td>
      <td className="px-3 py-2">{r.ip ?? '—'}</td>
    </tr>
  );
}

export function TablaBitacora({ pagina }: { pagina: PaginaBitacora | null }) {
  const { t, idioma } = useIdioma();
  const formato = new Intl.DateTimeFormat(idioma === 'es' ? 'es-BO' : 'en-US', { dateStyle: 'short', timeStyle: 'medium' });
  return (
    <div className="overflow-x-auto rounded-lg bg-white shadow">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{t('bitacora.titulo')}</caption>
        <thead className="bg-slate-100">
          <tr>
            {COLUMNAS.map((k) => <th key={k} scope="col" className="px-3 py-2">{t(k)}</th>)}
            <th scope="col" className="px-3 py-2">IP</th>
          </tr>
        </thead>
        <tbody>
          {pagina?.registros.length === 0 && <tr><td colSpan={7} className="px-3 py-4 text-slate-600">{t('bitacora.vacia')}</td></tr>}
          {pagina?.registros.map((r) => <Fila key={r.id} r={r} formato={formato} />)}
        </tbody>
      </table>
    </div>
  );
}
