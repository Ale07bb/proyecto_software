import { useState } from 'react';
import { consultarKardex, listarLotes } from '@/api/inventario';
import { Semaforo } from '@/components/Semaforo';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';

function Kardex({ loteId, alCerrar }: { loteId: number; alCerrar: () => void }) {
  const { t } = useIdioma();
  const k = useDatos(() => consultarKardex(loteId), [loteId]);
  if (k.cargando) return <p>{t('inicio.cargando')}</p>;
  if (!k.datos) return <p role="alert" className="text-red-700">{k.error}</p>;
  return (
    <section aria-label={t('inventario.kardex')} className="mt-2 rounded border border-slate-300 bg-slate-50 p-3">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold">{t('inventario.kardex')} — {k.datos.lote.numeroLote}</h3>
        <button type="button" className="underline" onClick={alCerrar}>{t('inventario.cerrarKardex')}</button>
      </div>
      <table className="w-full text-left text-sm">
        <thead>
          <tr><th scope="col">{t('comun.fecha')}</th><th scope="col">{t('inventario.movimiento')}</th><th scope="col" className="text-right">{t('comun.cantidad')}</th><th scope="col" className="text-right">{t('inventario.saldo')}</th><th scope="col">Ref.</th></tr>
        </thead>
        <tbody>
          {k.datos.movimientos.map((m) => (
            <tr key={m.id} className="border-t border-slate-200">
              <td>{new Date(m.fechaHora).toLocaleString()}</td>
              <td>{m.tipo}</td>
              <td className="text-right">{m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}</td>
              <td className="text-right">{m.stockResultante}</td>
              <td>{m.referencia ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Lotes de un medicamento en una sucursal, ordenados FEFO (vence primero, sale primero), con acceso al kardex de cada uno. */
export function LotesPanel({ medicamentoId, sucursalId }: { medicamentoId: number; sucursalId: number }) {
  const { t } = useIdioma();
  const lotes = useDatos(() => listarLotes(medicamentoId, sucursalId), [medicamentoId, sucursalId]);
  const [kardex, setKardex] = useState<number | null>(null);
  if (lotes.cargando) return <p>{t('inicio.cargando')}</p>;
  if (!lotes.datos) return <p role="alert" className="text-red-700">{lotes.error}</p>;
  return (
    <div className="space-y-2">
      <ul className="divide-y divide-slate-200">
        {lotes.datos.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
            <span className="font-mono">{l.numeroLote}</span>
            <span>{t('inventario.vencimiento')}: {l.fechaVencimiento}</span>
            <span>{l.stockActual} u.</span>
            <Semaforo color={l.semaforo} dias={l.diasParaVencer} />
            <button type="button" className="underline" onClick={() => setKardex(kardex === l.id ? null : l.id)}>{t('inventario.kardex')}</button>
          </li>
        ))}
      </ul>
      {kardex !== null && <Kardex loteId={kardex} alCerrar={() => setKardex(null)} />}
    </div>
  );
}
