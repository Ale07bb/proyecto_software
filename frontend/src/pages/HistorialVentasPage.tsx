import { useState, type FormEvent } from 'react';
import { anularVenta, listarVentas, obtenerComprobante, type Comprobante, type Venta } from '@/api/ventas';
import { textoError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Aviso, avisoOError, type MensajeAviso } from '@/components/Aviso';
import { estiloCampo } from '@/components/Campo';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';
import { bolivianos } from '@/utils/formato';
import { ComprobanteVenta } from './ventas/ComprobanteVenta';

function FormularioAnulacion({ venta, alAnular, alCancelar }: { venta: Venta; alAnular: (motivo: string) => Promise<void>; alCancelar: () => void }) {
  const { t } = useIdioma();
  const [motivo, setMotivo] = useState('');
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    void alAnular(motivo.trim());
  };
  return (
    <form onSubmit={enviar} aria-label={`${t('ventas.anular')} ${venta.nroFactura}`} className="flex flex-wrap items-end gap-2">
      <label className="text-sm">
        <span className="mb-1 block font-medium">{t('ventas.motivo')}</span>
        <input className={`${estiloCampo} w-80`} required minLength={5} maxLength={200} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      </label>
      <button type="submit" className="rounded bg-red-700 px-4 py-2 font-semibold text-white">{t('ventas.confirmarAnular')}</button>
      <button type="button" className="rounded border border-slate-400 px-4 py-2" onClick={alCancelar}>{t('comun.cancelar')}</button>
    </form>
  );
}

interface FilaProps {
  venta: Venta;
  puedeAnular: boolean;
  anulando: boolean;
  alVer: () => void;
  alAnular: () => void;
}

function FilaVenta({ venta: v, puedeAnular, anulando, alVer, alAnular }: FilaProps) {
  const { t } = useIdioma();
  return (
    <tr className="border-t border-slate-200">
      <td className="py-2 pr-3 font-mono text-sm">{v.nroFactura}</td>
      <td className="pr-3">{new Date(v.fechaHora).toLocaleString()}</td>
      <td className="pr-3">{v.sucursalNombre}</td>
      <td className="pr-3 text-right">{bolivianos(v.totalBruto)}</td>
      <td className="pr-3">{v.estado === 'ANULADA' ? <span className="font-semibold text-red-700">✖ {t('ventas.anulada')}</span> : '✔'}</td>
      <td className="space-x-2 whitespace-nowrap text-right">
        <button type="button" className="underline" onClick={alVer}>{t('ventas.ver')}</button>
        {puedeAnular && v.estado === 'COMPLETADA' && !anulando && <button type="button" className="text-red-700 underline" onClick={alAnular}>{t('ventas.anular')}</button>}
      </td>
    </tr>
  );
}

/** Historial de ventas: consultar comprobantes (`ventas:ver`) y anular con motivo (`ventas:anular`, RF-10). */
export function HistorialVentasPage() {
  const { t } = useIdioma();
  const { tiene } = useAuth();
  const ventas = useDatos(() => listarVentas(), []);
  const [comprobante, setComprobante] = useState<Comprobante | null>(null);
  const [anulando, setAnulando] = useState<Venta | null>(null);
  const [aviso, setAviso] = useState<MensajeAviso | null>(null);

  const ver = (v: Venta) => obtenerComprobante(v.id).then(setComprobante).catch((e: unknown) => setAviso({ tipo: 'error', texto: textoError(e) }));
  const anular = async (motivo: string) => {
    if (!anulando) return;
    try {
      await anularVenta(anulando.id, motivo);
      setAnulando(null);
      setAviso({ tipo: 'ok', texto: t('ventas.anuladaOk') });
      ventas.recargar();
    } catch (e) {
      setAviso({ tipo: 'error', texto: textoError(e) });
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t('ventas.historial')}</h1>
      <Aviso mensaje={avisoOError(aviso, ventas.error)} />
      {comprobante && <ComprobanteVenta comprobante={comprobante} alCerrar={() => setComprobante(null)} />}
      {anulando && <FormularioAnulacion venta={anulando} alAnular={anular} alCancelar={() => setAnulando(null)} />}
      {ventas.datos?.length === 0 && <p>{t('ventas.sinVentas')}</p>}
      {ventas.datos && ventas.datos.length > 0 && (
        <div className="overflow-x-auto rounded-lg bg-white p-4 shadow">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{t('ventas.historial')}</caption>
            <thead><tr><th scope="col" className="pb-2">{t('ventas.factura')}</th><th scope="col">{t('comun.fecha')}</th><th scope="col">{t('comun.sucursal')}</th><th scope="col" className="text-right">{t('ventas.total')}</th><th scope="col">{t('comun.estado')}</th><th scope="col" className="text-right">{t('comun.acciones')}</th></tr></thead>
            <tbody>{ventas.datos.map((v) => <FilaVenta key={v.id} venta={v} puedeAnular={tiene('ventas:anular')} anulando={anulando?.id === v.id} alVer={() => void ver(v)} alAnular={() => setAnulando(v)} />)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
