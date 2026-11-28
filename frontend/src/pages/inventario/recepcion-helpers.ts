import { recibirLote, type DatosRecepcion, type Medicamento } from '@/api/inventario';
import { textoError } from '@/api/client';

export type FormularioRecepcion = Omit<DatosRecepcion, 'sucursalId'>;

export const INICIAL_RECEPCION: FormularioRecepcion = {
  medicamentoId: 0,
  numeroLote: '',
  fechaFabricacion: '',
  fechaVencimiento: '',
  cantidad: 1,
  costoUnitario: 0,
};

export const fechaMinima6Meses = (): string => {
  const d = new Date();
  d.setDate(d.getDate() + 180);
  return d.toISOString().slice(0, 10);
};

export const fechaFabricacionSugerida = (): string => {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d.toISOString().slice(0, 10);
};

export const fechaVencimientoSugerida = (): string => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 2);
  return d.toISOString().slice(0, 10);
};

export const calcularDatosSugeridos = (med?: Medicamento): Partial<FormularioRecepcion> => {
  if (!med) return {};
  const sufijo = (med.codigoBarras || String(med.id)).slice(-4);
  const anio = new Date().getFullYear();
  const mes = String(new Date().getMonth() + 1).padStart(2, '0');
  return {
    numeroLote: `L${sufijo}-${anio}${mes}`,
    fechaFabricacion: fechaFabricacionSugerida(),
    fechaVencimiento: fechaVencimientoSugerida(),
    costoUnitario: Math.round(med.precioVentaBase * 0.7 * 100) / 100,
    cantidad: 50,
  };
};

export interface OpcionesEnvioRecepcion {
  medId: number;
  sucursalId: number;
  mensajeOk: string;
  alTerminar: (m: { tipo: 'ok' | 'error'; texto: string }) => void;
}

export const enviarRecepcionLote = async (d: FormularioRecepcion, opts: OpcionesEnvioRecepcion) => {
  if (!d.fechaFabricacion || !d.fechaVencimiento || !d.numeroLote.trim()) {
    opts.alTerminar({ tipo: 'error', texto: 'Por favor complete el lote y las fechas de fabricación y vencimiento' });
    return;
  }
  try {
    await recibirLote({ ...d, medicamentoId: d.medicamentoId || opts.medId, sucursalId: opts.sucursalId });
    opts.alTerminar({ tipo: 'ok', texto: opts.mensajeOk });
  } catch (err) {
    opts.alTerminar({ tipo: 'error', texto: textoError(err) });
  }
};
