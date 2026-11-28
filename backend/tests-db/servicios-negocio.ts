import { prisma } from '../src/database/prisma.js';
import { env } from '../src/config/env.js';
import { loggerDe } from '../src/config/logger.js';
import { crearAlertaRepository } from '../src/repositories/alerta.repository.js';
import { crearInventarioRepository } from '../src/repositories/inventario.repository.js';
import { crearMedicamentoRepository } from '../src/repositories/medicamento.repository.js';
import { crearOrdenCompraRepository } from '../src/repositories/ordenCompra.repository.js';
import { crearProveedorRepository } from '../src/repositories/proveedor.repository.js';
import { crearSucursalRepository } from '../src/repositories/sucursal.repository.js';
import { crearTransferenciaRepository } from '../src/repositories/transferencia.repository.js';
import { crearVentaRepository } from '../src/repositories/venta.repository.js';
import { crearContabilidadRepository } from '../src/repositories/contabilidad.repository.js';
import { crearReportesRepository } from '../src/repositories/reportes.repository.js';
import { crearNotificacionRepository } from '../src/repositories/notificacion.repository.js';
import { crearBiometriaRepository } from '../src/repositories/biometria.repository.js';
import { crearRespaldoRepository } from '../src/repositories/respaldo.repository.js';
import { AlertaService } from '../src/services/alerta.service.js';
import type { BitacoraService } from '../src/services/bitacora.service.js';
import { InventarioService } from '../src/services/inventario.service.js';
import { MedicamentoService } from '../src/services/medicamento.service.js';
import { OrdenCompraService } from '../src/services/ordenCompra.service.js';
import { PrecioService } from '../src/services/precio.service.js';
import { ProveedorService } from '../src/services/proveedor.service.js';
import { ReposicionService } from '../src/services/reposicion.service.js';
import { TransferenciaService } from '../src/services/transferencia.service.js';
import { VentaService } from '../src/services/venta.service.js';
import { ContabilidadService } from '../src/services/contabilidad.service.js';
import { ReportesService } from '../src/services/reportes.service.js';
import { NotificacionService } from '../src/services/notificacion.service.js';
import { BiometriaService } from '../src/services/biometria.service.js';
import { RespaldoService } from '../src/services/respaldo.service.js';
import { crearBusEventos } from '../src/shared/eventos.js';
import { crearFirmador } from '../src/shared/firma.js';

/** Servicios de los lotes A3 y A4 conectados a PostgreSQL real (para las pruebas de base de datos). `ahora` permite fijar la fecha. */
export const crearServiciosNegocio = (bitacora: BitacoraService, ahora: () => Date = () => new Date()) => {
  const medicamentos = crearMedicamentoRepository(prisma);
  const lotes = crearInventarioRepository(prisma);
  const sucursales = crearSucursalRepository(prisma);
  const proveedores = crearProveedorRepository(prisma);
  const ordenes = crearOrdenCompraRepository(prisma);
  const log = loggerDe('inventario');
  const eventos = crearBusEventos(log);
  const dep = { bitacora, log, ahora };
  const inventario = new InventarioService({ lotes, medicamentos, sucursales, ...dep });
  const precio = new PrecioService({ medicamentos, lotes, bitacora, log });
  const venta = new VentaService({ ventas: crearVentaRepository(prisma), lotes, medicamentos, eventos, ...dep });
  const contabilidad = new ContabilidadService({
    contabilidad: crearContabilidadRepository(prisma),
    sucursales,
    bitacora,
    log,
  });

  eventos.suscribir('compra.recibida', async (e) => void (await contabilidad.procesarEventoCompra(e)));
  eventos.suscribir('venta.confirmada', async (e) => void (await contabilidad.procesarEventoVenta(e)));
  eventos.suscribir('venta.anulada', async (e) => void (await contabilidad.procesarEventoAnulacionVenta(e)));

  return {
    eventos,
    medicamento: new MedicamentoService({ medicamentos, bitacora }),
    inventario,
    transferencia: new TransferenciaService({
      transferencias: crearTransferenciaRepository(prisma), lotes, medicamentos, sucursales, firmador: crearFirmador(env.JWT_SECRET), ...dep,
    }),
    alerta: new AlertaService({ alertas: crearAlertaRepository(prisma), lotes, ...dep }),
    proveedor: new ProveedorService({ proveedores, bitacora }),
    ordenCompra: new OrdenCompraService({ ordenes, proveedores, medicamentos, sucursales, inventario, eventos, ...dep }),
    reposicion: new ReposicionService({ medicamentos, lotes, sucursales, ordenes, ahora }),
    precio,
    venta,
    contabilidad,
    reportes: new ReportesService({ reportes: crearReportesRepository(prisma), log }),
    notificacion: new NotificacionService({ notificaciones: crearNotificacionRepository(prisma), log }),
    biometria: new BiometriaService({ biometria: crearBiometriaRepository(prisma), bitacora, log }),
    respaldo: new RespaldoService({ respaldos: crearRespaldoRepository(prisma), bitacora, log }),
  };
};
