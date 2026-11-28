import { useState, type FormEvent } from 'react';
import { consultarDisponibilidad, listarMedicamentos, solicitarTransferencia, type Disponibilidad } from '@/api/inventario';
import { listarSucursales } from '@/api/sistema';
import { textoError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Campo } from '@/components/Campo';
import { useDatos } from '@/hooks/useDatos';
import { useIdioma } from '@/i18n/IdiomaProvider';

interface Props {
  alTerminar: (mensaje: { tipo: 'ok' | 'error'; texto: string }) => void;
  alCancelar: () => void;
}

interface Sucursal {
  id: number;
  nombre: string;
  ciudad: string;
}

interface FormValues {
  origen: number;
  destinoFinal: number;
  medicamento: number;
  cantidad: number;
  observacion: string;
}

const primerId = (lista: { id: number }[]): number => lista[0]?.id ?? 0;

function textoStock(cant: number | undefined, udsDisp: string, sinStock: string): string {
  if (cant === undefined) return '';
  if (cant > 0) return ` (${cant} ${udsDisp})`;
  return ` (${sinStock})`;
}

function calcularDestino(esAdmin: boolean, destinoId: number, miSucursalId: number): number {
  if (esAdmin) return destinoId || 1;
  return miSucursalId;
}

function calcularOrigen(origenId: number, origenes: Sucursal[]): number {
  if (origenId && origenes.some((s) => s.id === origenId)) return origenId;
  return primerId(origenes);
}

function resolverSucursal(lista: Sucursal[], userSucId?: number) {
  const fallback = lista[0]?.id || 1;
  const id = userSucId ?? fallback;
  return { id, item: lista.find((s) => s.id === id) };
}

async function ejecutarEnvio(vals: FormValues, alTerminar: (m: { tipo: 'ok' | 'error'; texto: string }) => void, msgOk: string) {
  if (vals.origen === vals.destinoFinal) {
    alTerminar({ tipo: 'error', texto: 'Origen y destino no pueden ser la misma sucursal.' });
    return;
  }
  try {
    const obs = vals.observacion.trim();
    await solicitarTransferencia({
      origenId: vals.origen,
      destinoId: vals.destinoFinal,
      observacion: obs || undefined,
      items: [{ medicamentoId: vals.medicamento, cantidad: vals.cantidad }],
    });
    alTerminar({ tipo: 'ok', texto: msgOk });
  } catch (err) {
    alTerminar({ tipo: 'error', texto: textoError(err) });
  }
}

interface CampoDestinoProps {
  esAdmin: boolean;
  destinoId: number;
  setDestinoId: (id: number) => void;
  sucursales: Sucursal[];
  origenId: number;
  miSucursal?: Sucursal;
}

function CampoDestino({ esAdmin, destinoId, setDestinoId, sucursales, origenId, miSucursal }: CampoDestinoProps) {
  const { t } = useIdioma();
  if (esAdmin) {
    const destinos = sucursales.filter((s) => s.id !== origenId);
    return (
      <Campo id="t-destino" etiqueta={t('transf.destinoSolicitante')}>
        {(p) => (
          <select
            {...p}
            value={destinoId}
            onChange={(e) => setDestinoId(Number(e.target.value))}
            className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none"
          >
            {destinos.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre} — {s.ciudad}
              </option>
            ))}
          </select>
        )}
      </Campo>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <span className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
        {t('transf.destinoSolicitante')}
      </span>
      <div
        id="t-destino-readonly"
        className="flex h-10 items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800"
      >
        <span>{miSucursal ? `${miSucursal.nombre} — ${miSucursal.ciudad}` : t('transf.tuSucursal')}</span>
        <span className="rounded bg-cobalt/10 px-2 py-0.5 text-xs font-semibold text-cobalt">
          {t('transf.tuSucursal')}
        </span>
      </div>
    </div>
  );
}

interface CampoOrigenProps {
  origen: number;
  setOrigenId: (id: number) => void;
  origenes: Sucursal[];
  dispMap: Map<number, number>;
}

function CampoOrigen({ origen, setOrigenId, origenes, dispMap }: CampoOrigenProps) {
  const { t } = useIdioma();
  const uds = t('transf.udsDisp');
  const sin = t('transf.sinStock');
  return (
    <Campo id="t-origen" etiqueta={t('transf.origenProveedor')}>
      {(p) => (
        <select
          {...p}
          value={origen}
          onChange={(e) => setOrigenId(Number(e.target.value))}
          className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none"
        >
          {origenes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre} — {s.ciudad}{textoStock(dispMap.get(s.id), uds, sin)}
            </option>
          ))}
        </select>
      )}
    </Campo>
  );
}

interface CampoMedProps {
  medicamento: number;
  setMedicamentoId: (id: number) => void;
  medicamentos: { id: number; nombreComercial: string }[];
  cantidad: number;
  setCantidad: (c: number) => void;
}

function CampoMedYCantidad({ medicamento, setMedicamentoId, medicamentos, cantidad, setCantidad }: CampoMedProps) {
  const { t } = useIdioma();
  return (
    <>
      <Campo id="t-med" etiqueta={t('comun.medicamento')}>
        {(p) => (
          <select
            {...p}
            value={medicamento}
            onChange={(e) => setMedicamentoId(Number(e.target.value))}
            className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none"
          >
            {medicamentos.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombreComercial}
              </option>
            ))}
          </select>
        )}
      </Campo>
      <Campo id="t-cant" etiqueta={t('comun.cantidad')}>
        {(p) => (
          <input
            {...p}
            type="number"
            required
            min="1"
            max="1000000"
            placeholder="Ej. 10"
            value={cantidad}
            onChange={(e) => setCantidad(Number(e.target.value))}
            className="h-10 rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none"
          />
        )}
      </Campo>
    </>
  );
}

function DisponibilidadBanner({ stockOrigen, dispLista }: { stockOrigen: number; dispLista: Disponibilidad[] }) {
  const { t } = useIdioma();
  if (dispLista.length === 0) return null;
  return (
    <div className="space-y-2">
      {stockOrigen > 0 ? (
        <div className="flex items-center gap-2 rounded-lg bg-emerald/10 p-2.5 text-xs font-semibold text-emerald">
          <span className="glyph-text">✔</span>
          <span>{t('transf.stockDisponible')}: {stockOrigen} {t('transf.udsDisp')}. {t('transf.infoFefo')}</span>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs font-semibold text-amber-800">
          <span className="glyph-text">⚠</span>
          <span>{t('transf.alertaSinStock')}</span>
        </div>
      )}
      <p className="text-xs text-slate-500">
        {t('transf.disponible')}: {dispLista.map((d) => `${d.sucursalNombre}: ${d.disponible} u.`).join(' · ')}
      </p>
    </div>
  );
}

function CampoObservacion({ valor, alCambiar }: { valor: string; alCambiar: (v: string) => void }) {
  return (
    <div className="sm:col-span-2">
      <label htmlFor="t-obs" className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-700">
        Motivo / Observación
      </label>
      <input
        id="t-obs"
        type="text"
        placeholder="Ej. Reposición por quiebre de stock en sucursal"
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        className="h-10 w-full rounded-lg border border-border-clean px-3 text-sm focus:border-cobalt focus:outline-none"
      />
    </div>
  );
}

export function SolicitudForm({ alTerminar, alCancelar }: Props) {
  const { t } = useIdioma();
  const { usuario } = useAuth();
  const esAdmin = usuario?.rol === 'ADMINISTRADOR';
  const sucursales = useDatos(() => listarSucursales(), []);
  const medicamentos = useDatos(() => listarMedicamentos(undefined, 'ACTIVO'), []);
  const listaSuc = sucursales.datos ?? [];
  const miSuc = resolverSucursal(listaSuc, usuario?.sucursalId);

  const [origenId, setOrigenId] = useState(0);
  const [destinoId, setDestinoId] = useState(esAdmin ? 1 : miSuc.id);
  const [medicamentoId, setMedicamentoId] = useState(0);
  const [cantidad, setCantidad] = useState(1);
  const [observacion, setObservacion] = useState('');

  const destinoFinal = calcularDestino(esAdmin, destinoId, miSuc.id);
  const origenes = listaSuc.filter((s) => s.id !== destinoFinal);
  const origen = calcularOrigen(origenId, origenes);
  const medicamento = medicamentoId || primerId(medicamentos.datos ?? []);

  const disp = useDatos(() => (medicamento ? consultarDisponibilidad(medicamento) : Promise.resolve([])), [medicamento]);
  const dispLista = disp.datos ?? [];
  const dispMap = new Map(dispLista.map((d) => [d.sucursalId, d.disponible]));
  const stockOrigen = dispMap.get(origen) ?? 0;

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    void ejecutarEnvio({ origen, destinoFinal, medicamento, cantidad, observacion }, alTerminar, t('transf.solicitada'));
  };

  return (
    <form onSubmit={enviar} aria-label={t('transf.solicitar')} className="grid gap-4 rounded-xl border border-border-clean bg-surface p-6 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
      <CampoDestino esAdmin={esAdmin} destinoId={destinoFinal} setDestinoId={setDestinoId} sucursales={listaSuc} origenId={origen} miSucursal={miSuc.item} />
      <CampoOrigen origen={origen} setOrigenId={setOrigenId} origenes={origenes} dispMap={dispMap} />
      <CampoMedYCantidad medicamento={medicamento} setMedicamentoId={setMedicamentoId} medicamentos={medicamentos.datos ?? []} cantidad={cantidad} setCantidad={setCantidad} />
      <CampoObservacion valor={observacion} alCambiar={setObservacion} />
      <div className="sm:col-span-2 lg:col-span-4 rounded-lg bg-slate-50 p-3 border border-slate-200">
        <DisponibilidadBanner stockOrigen={stockOrigen} dispLista={dispLista} />
      </div>
      <div className="flex justify-end gap-3 sm:col-span-2 lg:col-span-4">
        <button type="button" onClick={alCancelar} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">{t('comun.cancelar')}</button>
        <button type="submit" className="rounded-lg bg-primary-orange px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-orange-600">{t('transf.enviar')}</button>
      </div>
    </form>
  );
}
