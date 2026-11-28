import type {
  BalanceComprobacionResumen,
  ComprobanteContable,
  EstadoComprobante,
  FilaBalanceComprobacion,
  LibroDiarioResumen,
  LibroMayorResumen,
  MovimientoMayor,
  TipoCuenta,
} from './contabilidad';

export interface MayorCuentaRaw {
  cuentaId?: number;
  codigo: string;
  nombre: string;
  tipo: TipoCuenta;
  sumaDebe?: number;
  sumaHaber?: number;
  saldoDeudor?: number;
  saldoAcreedor?: number;
  movimientos?: {
    asientoId: number;
    nroComprobante: string;
    fechaContable?: string;
    fecha?: string;
    glosa: string;
    debe: number;
    haber: number;
    saldoAcumulado?: number;
    saldo?: number;
  }[];
}

export const formatearFechaSegura = (fechaRaw?: string | null): string => {
  if (!fechaRaw) return '—';
  if (/^\d{4}-\d{2}-\d{2}/.test(fechaRaw)) {
    return fechaRaw.slice(0, 10);
  }
  const d = new Date(fechaRaw);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toISOString().slice(0, 10);
};

export const normalizarEstadoComprobante = (estadoRaw?: string | null): EstadoComprobante => {
  const e = (estadoRaw || '').toUpperCase();
  if (['VALIDO', 'CONTABILIZADO', 'VIGENTE', 'APROBADO', 'ACTIVO'].includes(e)) {
    return 'VIGENTE';
  }
  return 'ANULADO';
};

export const normalizarAsientos = (r: ComprobanteContable[]): ComprobanteContable[] =>
  r.map((a) => ({
    ...a,
    fecha: formatearFechaSegura(a.fecha || (a as unknown as { fechaContable?: string }).fechaContable),
    estado: normalizarEstadoComprobante(a.estado),
    detalles: (a.detalles ?? []).map((d) => ({
      ...d,
      concepto: d.concepto || (d as unknown as { glosaLinea?: string }).glosaLinea || a.glosa || '',
    })),
  }));

export const normalizarLibroDiario = (
  r: LibroDiarioResumen | ComprobanteContable[],
  gestionId?: number,
): LibroDiarioResumen => {
  if (Array.isArray(r)) {
    const asientos = normalizarAsientos(r);
    return {
      gestionId: gestionId ?? 2026,
      totalDebe: asientos.reduce((acc, a) => acc + (a.totalDebe ?? 0), 0),
      totalHaber: asientos.reduce((acc, a) => acc + (a.totalHaber ?? 0), 0),
      asientos,
    };
  }
  return {
    gestionId: r.gestionId ?? gestionId ?? 2026,
    totalDebe: r.totalDebe ?? 0,
    totalHaber: r.totalHaber ?? 0,
    asientos: r.asientos ?? [],
  };
};

const mapearMovimientoRaw = (m: NonNullable<MayorCuentaRaw['movimientos']>[number]): MovimientoMayor => ({
  asientoId: m.asientoId,
  nroComprobante: m.nroComprobante,
  fecha: m.fecha ?? m.fechaContable ?? '',
  glosa: m.glosa,
  debe: m.debe ?? 0,
  haber: m.haber ?? 0,
  saldo: m.saldo ?? m.saldoAcumulado ?? 0,
});

const cuentaVacia: MayorCuentaRaw = {
  codigo: '',
  nombre: '',
  tipo: 'ACTIVO',
  sumaDebe: 0,
  sumaHaber: 0,
  saldoDeudor: 0,
  saldoAcreedor: 0,
  movimientos: [],
};

export const mapearMayorRaw = (raw: MayorCuentaRaw | undefined, cuentaCodigo: string): LibroMayorResumen => {
  const c = raw || cuentaVacia;
  const movimientos: MovimientoMayor[] = (c.movimientos || []).map(mapearMovimientoRaw);
  const totalDebe = c.sumaDebe || movimientos.reduce((a, b) => a + b.debe, 0);
  const totalHaber = c.sumaHaber || movimientos.reduce((a, b) => a + b.haber, 0);
  const saldoFinal = c.saldoDeudor || c.saldoAcreedor || 0;

  return {
    cuenta: {
      codigo: c.codigo || cuentaCodigo,
      nombre: c.nombre || '',
      tipo: c.tipo || 'ACTIVO',
      nivel: 5,
      codigoPadre: null,
      imputable: true,
      estado: 'ACTIVA',
    },
    movimientos,
    totalDebe,
    totalHaber,
    saldoFinal,
  };
};

const mapearFilaBc = (f: FilaBalanceComprobacion & { sumaDebe?: number; sumaHaber?: number }): FilaBalanceComprobacion => ({
  codigo: f.codigo,
  nombre: f.nombre,
  nivel: f.nivel ?? 5,
  totalDebe: f.totalDebe ?? f.sumaDebe ?? 0,
  totalHaber: f.totalHaber ?? f.sumaHaber ?? 0,
  saldoDeudor: f.saldoDeudor ?? 0,
  saldoAcreedor: f.saldoAcreedor ?? 0,
});

const construirBalanceDesdeArray = (
  filasRaw: (FilaBalanceComprobacion & { sumaDebe?: number; sumaHaber?: number })[],
  gestionId: number,
): BalanceComprobacionResumen => {
  const filas = filasRaw.map(mapearFilaBc);
  return {
    gestionId,
    filas,
    totalDebe: filas.reduce((acc, f) => acc + f.totalDebe, 0),
    totalHaber: filas.reduce((acc, f) => acc + f.totalHaber, 0),
    totalDeudor: filas.reduce((acc, f) => acc + f.saldoDeudor, 0),
    totalAcreedor: filas.reduce((acc, f) => acc + f.saldoAcreedor, 0),
    cuadrado: true,
  };
};

export const normalizarBalanceComprobacion = (
  r: BalanceComprobacionResumen | (FilaBalanceComprobacion & { sumaDebe?: number; sumaHaber?: number })[],
  gestionId = 2026,
): BalanceComprobacionResumen => {
  if (Array.isArray(r)) return construirBalanceDesdeArray(r, gestionId);
  return r;
};
