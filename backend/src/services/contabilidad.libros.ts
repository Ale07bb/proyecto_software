import type {
  AsientoContableDTO,
  ContabilidadRepository,
  CuentaContableDTO,
  FiltroComprobantes,
  LineaBalanceComprobacionDTO,
  MayorCuentaDTO,
  MayorMovimientoDTO,
  MovimientoCuentaRaw,
} from '../repositories/contabilidad.tipos.js';
import { calcularSaldoCuenta } from './contabilidad.reglas.js';
import { factoryExportador, type FormatoExportacion } from './contabilidad.exportador.js';

export const generarLibroDiario = (lista: AsientoContableDTO[], formato: FormatoExportacion) => {
  if (formato === 'json') return lista;
  const aplanadas = lista.flatMap((a) =>
    a.detalles.map((d) => ({
      fecha: a.fechaContable,
      nroComprobante: a.nroComprobante,
      glosa: a.glosa,
      cuentaCodigo: d.cuentaCodigo,
      cuentaNombre: d.cuentaNombre,
      debe: d.debe,
      haber: d.haber,
    })),
  );
  const columnas = [
    { clave: 'fecha', cabecera: 'Fecha', ancho: 12 },
    { clave: 'nroComprobante', cabecera: 'N° Comprobante', ancho: 18 },
    { clave: 'glosa', cabecera: 'Glosa', ancho: 38 },
    { clave: 'cuentaCodigo', cabecera: 'Código', ancho: 12 },
    { clave: 'cuentaNombre', cabecera: 'Cuenta', ancho: 28 },
    { clave: 'debe', cabecera: 'Debe', ancho: 15, esMoneda: true, alineacion: 'der' as const },
    { clave: 'haber', cabecera: 'Haber', ancho: 15, esMoneda: true, alineacion: 'der' as const },
  ];
  return factoryExportador(formato, columnas).exportar('Libro Diario Oficial', aplanadas);
};

export const generarBalanceComprobacion = (lineas: LineaBalanceComprobacionDTO[], formato: FormatoExportacion) => {
  if (formato === 'json') return lineas;
  const columnas = [
    { clave: 'codigo', cabecera: 'Código Cuenta', ancho: 14 },
    { clave: 'nombre', cabecera: 'Nombre Cuenta', ancho: 34 },
    { clave: 'sumaDebe', cabecera: 'Debe (Bs)', ancho: 18, esMoneda: true, alineacion: 'der' as const },
    { clave: 'sumaHaber', cabecera: 'Haber (Bs)', ancho: 18, esMoneda: true, alineacion: 'der' as const },
    { clave: 'saldoDeudor', cabecera: 'Saldo Deudor (Bs)', ancho: 18, esMoneda: true, alineacion: 'der' as const },
    { clave: 'saldoAcreedor', cabecera: 'Saldo Acreedor (Bs)', ancho: 18, esMoneda: true, alineacion: 'der' as const },
  ];
  return factoryExportador(formato, columnas).exportar('Balance de Comprobación de Sumas y Saldos', lineas);
};

export const armarLibroMayor = async (repo: ContabilidadRepository, filtro: FiltroComprobantes, formato: FormatoExportacion) => {
  const whereAsiento = {
    estado: 'VALIDO',
    ...(filtro.sucursalId ? { sucursalId: filtro.sucursalId } : {}),
    ...(filtro.gestionId ? { gestionId: filtro.gestionId } : {}),
  };
  const cuentas = (await repo.listarCuentas()).filter((c: CuentaContableDTO) => c.aceptaMovimiento);
  const resultado: MayorCuentaDTO[] = [];
  for (const c of cuentas) {
    const movs = await repo.listarMovimientosMayor(c.id, whereAsiento);
    let sumaDebe = 0;
    let sumaHaber = 0;
    let saldo = 0;
    const esDeudor = c.tipo === 'ACTIVO' || c.tipo === 'GASTO';
    const movimientos = movs.map((m: MovimientoCuentaRaw) => {
      sumaDebe += m.debe;
      sumaHaber += m.haber;
      saldo = esDeudor ? saldo + m.debe - m.haber : saldo + m.haber - m.debe;
      return {
        asientoId: m.asientoId,
        nroComprobante: m.nroComprobante,
        fechaContable: m.fechaContable.toISOString().slice(0, 10),
        glosa: m.glosa,
        debe: m.debe,
        haber: m.haber,
        saldoAcumulado: saldo,
      };
    });
    const s = calcularSaldoCuenta(c.tipo, sumaDebe, sumaHaber);
    resultado.push({
      cuentaId: c.id,
      codigo: c.codigo,
      nombre: c.nombre,
      tipo: c.tipo,
      sumaDebe: s.sumaDebe,
      sumaHaber: s.sumaHaber,
      saldoDeudor: s.saldoDeudor,
      saldoAcreedor: s.saldoAcreedor,
      movimientos,
    });
  }
  if (formato === 'json') return resultado;
  const aplanadas = resultado.flatMap((r) => r.movimientos.map((m: MayorMovimientoDTO) => ({ codigo: r.codigo, nombre: r.nombre, ...m })));
  const cols = [
    { clave: 'codigo', cabecera: 'Código', ancho: 10 },
    { clave: 'nombre', cabecera: 'Cuenta', ancho: 22 },
    { clave: 'fechaContable', cabecera: 'Fecha', ancho: 12 },
    { clave: 'nroComprobante', cabecera: 'Comprobante', ancho: 18 },
    { clave: 'glosa', cabecera: 'Glosa', ancho: 32 },
    { clave: 'debe', cabecera: 'Debe', ancho: 13, esMoneda: true, alineacion: 'der' as const },
    { clave: 'haber', cabecera: 'Haber', ancho: 13, esMoneda: true, alineacion: 'der' as const },
    { clave: 'saldoAcumulado', cabecera: 'Saldo', ancho: 14, esMoneda: true, alineacion: 'der' as const },
  ];
  return factoryExportador(formato, cols).exportar('Libro Mayor General', aplanadas);
};

