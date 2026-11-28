import type { Logger } from 'pino';
import type { FormatoExportacion, ContenidoExportado } from './contabilidad.exportador.js';
import { exportarReporteGenerico, type ColumnaReporte } from './reportes.exportador.js';
import { calcularResumenFiscal, calcularKpisGenerales } from './reportes.reglas.js';
import type { ReportesRepository, ReporteVentaItem, ReporteRotacionItem, ReporteProveedorItem, ReporteInventarioMensualItem } from '../repositories/reportes.repository.js';

export interface ReportesServiceDeps {
  reportes: ReportesRepository;
  log?: Logger;
}

export class ReportesService {
  constructor(private readonly deps: ReportesServiceDeps) {}

  async reporteVentas(filtros: { desde?: string; hasta?: string; sucursalId?: number; formato?: FormatoExportacion }): Promise<ReporteVentaItem[] | ContenidoExportado> {
    const d = filtros.desde ? new Date(filtros.desde) : undefined;
    const h = filtros.hasta ? new Date(filtros.hasta) : undefined;
    const datos = await this.deps.reportes.obtenerVentas({ desde: d, hasta: h, sucursalId: filtros.sucursalId });

    if (!filtros.formato || filtros.formato === 'json') return datos;

    const columnas: ColumnaReporte<ReporteVentaItem>[] = [
      { clave: 'nroFactura', cabecera: 'Nro Factura', ancho: 16 },
      { clave: 'fecha', cabecera: 'Fecha', ancho: 12 },
      { clave: 'sucursalNombre', cabecera: 'Sucursal', ancho: 20 },
      { clave: 'totalBruto', cabecera: 'Total Bruto Bs', ancho: 16, esMoneda: true, alineacion: 'der' },
      { clave: 'descuento', cabecera: 'Descuento Bs', ancho: 14, esMoneda: true, alineacion: 'der' },
      { clave: 'totalNeto', cabecera: 'Total Neto Bs', ancho: 16, esMoneda: true, alineacion: 'der' },
      { clave: 'estado', cabecera: 'Estado', ancho: 14 },
    ];
    return exportarReporteGenerico('Reporte Consolidado de Ventas', datos, columnas, filtros.formato);
  }

  async reporteRotacion(filtros: { sucursalId?: number; formato?: FormatoExportacion }): Promise<ReporteRotacionItem[] | ContenidoExportado> {
    const datos = await this.deps.reportes.obtenerRotacion(filtros.sucursalId);
    if (!filtros.formato || filtros.formato === 'json') return datos;

    const columnas: ColumnaReporte<ReporteRotacionItem>[] = [
      { clave: 'codigoBarras', cabecera: 'Codigo', ancho: 14 },
      { clave: 'nombreComercial', cabecera: 'Medicamento', ancho: 32 },
      { clave: 'stockActual', cabecera: 'Stock Actual', ancho: 14, esMoneda: true, alineacion: 'der' },
      { clave: 'ventasUnidades', cabecera: 'Salidas Periodo', ancho: 16, esMoneda: true, alineacion: 'der' },
      { clave: 'indiceRotacion', cabecera: 'Indice Rotacion', ancho: 16, esMoneda: true, alineacion: 'der' },
      { clave: 'diasRotacion', cabecera: 'Dias Rotacion', ancho: 14, esMoneda: true, alineacion: 'der' },
      { clave: 'clasificacion', cabecera: 'Rotacion', ancho: 14 },
    ];
    return exportarReporteGenerico('Reporte de Rotacion de Inventario', datos, columnas, filtros.formato);
  }

  async reporteProveedores(filtros: { desde?: string; hasta?: string; formato?: FormatoExportacion }): Promise<ReporteProveedorItem[] | ContenidoExportado> {
    const d = filtros.desde ? new Date(filtros.desde) : undefined;
    const h = filtros.hasta ? new Date(filtros.hasta) : undefined;
    const datos = await this.deps.reportes.obtenerComprasProveedores({ desde: d, hasta: h });

    if (!filtros.formato || filtros.formato === 'json') return datos;

    const columnas: ColumnaReporte<ReporteProveedorItem>[] = [
      { clave: 'nit', cabecera: 'NIT', ancho: 16 },
      { clave: 'razonSocial', cabecera: 'Proveedor', ancho: 30 },
      { clave: 'totalOrdenes', cabecera: 'Total OC', ancho: 12, esMoneda: true, alineacion: 'der' },
      { clave: 'ordenesCompletadas', cabecera: 'Completadas', ancho: 14, esMoneda: true, alineacion: 'der' },
      { clave: 'montoTotalComprado', cabecera: 'Monto Total Bs', ancho: 18, esMoneda: true, alineacion: 'der' },
    ];
    return exportarReporteGenerico('Reporte de Compras por Proveedor', datos, columnas, filtros.formato);
  }

  async reporteInventarioMensual(filtros: { sucursalId?: number; formato?: FormatoExportacion }): Promise<ReporteInventarioMensualItem[] | ContenidoExportado> {
    const datos = await this.deps.reportes.obtenerInventarioMensual(filtros.sucursalId);
    if (!filtros.formato || filtros.formato === 'json') return datos;

    const columnas: ColumnaReporte<ReporteInventarioMensualItem>[] = [
      { clave: 'codigoBarras', cabecera: 'Codigo', ancho: 12 },
      { clave: 'nombreComercial', cabecera: 'Medicamento', ancho: 32 },
      { clave: 'sucursalNombre', cabecera: 'Sucursal', ancho: 16 },
      { clave: 'numeroLote', cabecera: 'Lote', ancho: 14 },
      { clave: 'fechaVencimiento', cabecera: 'Vencimiento', ancho: 12 },
      { clave: 'stockActual', cabecera: 'Stock', ancho: 10, esMoneda: true, alineacion: 'der' },
      { clave: 'costoUnitario', cabecera: 'Costo Unit Bs', ancho: 14, esMoneda: true, alineacion: 'der' },
      { clave: 'valorTotal', cabecera: 'Total Valorado', ancho: 16, esMoneda: true, alineacion: 'der' },
    ];
    return exportarReporteGenerico('Reporte Mensual de Inventario Valorado', datos, columnas, filtros.formato);
  }

  async reporteFiscal(filtros: { mes: number; anio: number; sucursalId?: number; formato?: FormatoExportacion }) {
    const primerDia = new Date(filtros.anio, filtros.mes - 1, 1);
    const ultimoDia = new Date(filtros.anio, filtros.mes, 0, 23, 59, 59);

    const raw = await this.deps.reportes.obtenerDatosFiscales({ desde: primerDia, hasta: ultimoDia, sucursalId: filtros.sucursalId });
    const resumen = calcularResumenFiscal(raw.ventas, raw.compras);

    if (!filtros.formato || filtros.formato === 'json') return resumen;

    const filas = [
      { concepto: 'Ventas Totales Brutas', baseImponible: resumen.totalVentasBrutas, debitoIva: resumen.debitoFiscalIva, creditoIva: 0, it: resumen.impuestoTransaccionesIt },
      { concepto: 'Compras Totales de Mercaderia', baseImponible: resumen.totalComprasBrutas, debitoIva: 0, creditoIva: resumen.creditoFiscalIva, it: 0 },
      { concepto: 'Saldo IVA a Favor del Fisco', baseImponible: 0, debitoIva: resumen.saldoIvaFavorFisco, creditoIva: 0, it: 0 },
      { concepto: 'Saldo IVA a Favor del Contribuyente', baseImponible: 0, debitoIva: 0, creditoIva: resumen.saldoIvaFavorContribuyente, it: 0 },
    ];
    const columnas: ColumnaReporte<{ concepto: string; baseImponible: number; debitoIva: number; creditoIva: number; it: number }>[] = [
      { clave: 'concepto', cabecera: 'Concepto Tributario', ancho: 40 },
      { clave: 'baseImponible', cabecera: 'Base Imponible Bs', ancho: 20, esMoneda: true, alineacion: 'der' },
      { clave: 'debitoIva', cabecera: 'Debito IVA (13%)', ancho: 18, esMoneda: true, alineacion: 'der' },
      { clave: 'creditoIva', cabecera: 'Credito IVA (13%)', ancho: 18, esMoneda: true, alineacion: 'der' },
      { clave: 'it', cabecera: 'IT por Pagar (3%)', ancho: 18, esMoneda: true, alineacion: 'der' },
    ];
    return exportarReporteGenerico(`Reporte Fiscal Ley 843 Periodo ${filtros.mes}-${filtros.anio}`, filas, columnas, filtros.formato);
  }

  async obtenerIndicadores(sucursalId?: number) {
    const raw = await this.deps.reportes.obtenerDatosKpis(sucursalId);
    return calcularKpisGenerales(raw.ventas, raw.inventario, raw.totalCompras, raw.alertasActivas);
  }
}
