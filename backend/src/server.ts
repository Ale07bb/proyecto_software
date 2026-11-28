import { crearApp } from './app.js';
import { env } from './config/env.js';
import { logger, loggerDe, nivelPorDefecto, vaciarLogs } from './config/logger.js';
import { registrarManejadoresDeProceso } from './config/proceso.js';
import { prisma } from './database/prisma.js';
import { crearSucursalRepository } from './repositories/sucursal.repository.js';
import { crearUsuarioRepository } from './repositories/usuario.repository.js';
import { crearRolRepository } from './repositories/rol.repository.js';
import { crearBitacoraRepository } from './repositories/bitacora.repository.js';
import { crearSaludRepository } from './repositories/salud.repository.js';
import { crearMedicamentoRepository } from './repositories/medicamento.repository.js';
import { crearInventarioRepository } from './repositories/inventario.repository.js';
import { crearTransferenciaRepository } from './repositories/transferencia.repository.js';
import { crearAlertaRepository } from './repositories/alerta.repository.js';
import { crearProveedorRepository } from './repositories/proveedor.repository.js';
import { crearOrdenCompraRepository } from './repositories/ordenCompra.repository.js';
import { crearVentaRepository } from './repositories/venta.repository.js';
import { crearContabilidadRepository } from './repositories/contabilidad.repository.js';
import { crearReportesRepository } from './repositories/reportes.repository.js';
import { crearNotificacionRepository } from './repositories/notificacion.repository.js';
import { crearBiometriaRepository } from './repositories/biometria.repository.js';
import { crearRespaldoRepository } from './repositories/respaldo.repository.js';
import { SucursalService } from './services/sucursal.service.js';
import { AuthService } from './services/auth.service.js';
import { UsuarioService } from './services/usuario.service.js';
import { RolService } from './services/rol.service.js';
import { BitacoraService } from './services/bitacora.service.js';
import { TokenService } from './services/token.service.js';
import { SaludService } from './services/salud.service.js';
import { LogClienteService } from './services/logCliente.service.js';
import { MedicamentoService } from './services/medicamento.service.js';
import { InventarioService } from './services/inventario.service.js';
import { TransferenciaService } from './services/transferencia.service.js';
import { AlertaService } from './services/alerta.service.js';
import { ProveedorService } from './services/proveedor.service.js';
import { OrdenCompraService } from './services/ordenCompra.service.js';
import { ReposicionService } from './services/reposicion.service.js';
import { PrecioService } from './services/precio.service.js';
import { VentaService } from './services/venta.service.js';
import { ContabilidadService } from './services/contabilidad.service.js';
import { ReportesService } from './services/reportes.service.js';
import { NotificacionService } from './services/notificacion.service.js';
import { BiometriaService } from './services/biometria.service.js';
import { RespaldoService } from './services/respaldo.service.js';
import { crearBusEventos } from './shared/eventos.js';
import { programarAlertas } from './jobs/alertas.job.js';
import { crearFirmador } from './shared/firma.js';

const log = loggerDe('servidor');

// Raiz de composicion: aqui (y solo aqui) se conectan las capas reales.
const sucursales = crearSucursalRepository(prisma);
const usuarios = crearUsuarioRepository(prisma);
const roles = crearRolRepository(prisma);
const tokens = new TokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN);
const bitacora = new BitacoraService(crearBitacoraRepository(prisma));

const medicamentos = crearMedicamentoRepository(prisma);
const lotes = crearInventarioRepository(prisma);
const logInventario = loggerDe('inventario');
const alerta = new AlertaService({ alertas: crearAlertaRepository(prisma), lotes, bitacora, log: logInventario });
const inventario = new InventarioService({ lotes, medicamentos, sucursales, bitacora, log: logInventario });

const logCompras = loggerDe('compras');
const logVentas = loggerDe('ventas');
const logContabilidad = loggerDe('contabilidad');

const contabilidad = new ContabilidadService({
  contabilidad: crearContabilidadRepository(prisma),
  sucursales,
  bitacora,
  log: logContabilidad,
});

const eventos = crearBusEventos(logCompras);
// Consumo confiable de eventos de negocio: A6 registra comprobantes de compras y ventas bajo Ley 843
eventos.suscribir('compra.recibida', async (e) => {
  logCompras.info({ ordenId: e.ordenId, numero: e.numero, total: e.total }, 'Evento compra.recibida');
  await contabilidad.procesarEventoCompra(e);
});
eventos.suscribir('venta.confirmada', async (e) => {
  logVentas.info({ ventaId: e.ventaId, nroFactura: e.nroFactura, total: e.totalBruto }, 'Evento venta.confirmada');
  await contabilidad.procesarEventoVenta(e);
});
eventos.suscribir('venta.anulada', async (e) => {
  logVentas.info({ ventaId: e.ventaId, nroFactura: e.nroFactura, total: e.totalBruto }, 'Evento venta.anulada');
  await contabilidad.procesarEventoAnulacionVenta(e);
});
const proveedores = crearProveedorRepository(prisma);
const ordenes = crearOrdenCompraRepository(prisma);

const logReportes = loggerDe('reportes');
const logNotificaciones = loggerDe('notificaciones');
const logBiometria = loggerDe('biometria');
const logRespaldos = loggerDe('respaldos');

const reportes = new ReportesService({ reportes: crearReportesRepository(prisma), log: logReportes });
const notificacion = new NotificacionService({ notificaciones: crearNotificacionRepository(prisma), log: logNotificaciones });
const biometria = new BiometriaService({ biometria: crearBiometriaRepository(prisma), bitacora, log: logBiometria });
const respaldo = new RespaldoService({ respaldos: crearRespaldoRepository(prisma), bitacora, log: logRespaldos });

const app = crearApp({
  tokens,
  bitacora,
  sucursal: new SucursalService(sucursales),
  auth: new AuthService(usuarios, tokens, bitacora),
  usuario: new UsuarioService(usuarios, roles, sucursales, bitacora),
  rol: new RolService(roles, bitacora),
  salud: new SaludService(crearSaludRepository(prisma)),
  logCliente: new LogClienteService(loggerDe('cliente')),
  medicamento: new MedicamentoService({ medicamentos, bitacora }),
  inventario,
  transferencia: new TransferenciaService({
    transferencias: crearTransferenciaRepository(prisma), lotes, medicamentos, sucursales, bitacora,
    firmador: crearFirmador(env.JWT_SECRET), log: logInventario,
  }),
  alerta,
  proveedor: new ProveedorService({ proveedores, bitacora }),
  ordenCompra: new OrdenCompraService({ ordenes, proveedores, medicamentos, sucursales, inventario, bitacora, eventos, log: logCompras }),
  reposicion: new ReposicionService({ medicamentos, lotes, sucursales, ordenes }),
  precio: new PrecioService({ medicamentos, lotes, bitacora, log: logCompras }),
  venta: new VentaService({ ventas: crearVentaRepository(prisma), lotes, medicamentos, bitacora, eventos, log: logVentas }),
  contabilidad,
  reportes,
  notificacion,
  biometria,
  respaldo,
});
const detenerAlertas = programarAlertas(alerta, logInventario);

const server = app.listen(env.PORT, () => {
  log.info(
    { puerto: env.PORT, entorno: env.NODE_ENV, nivelLog: nivelPorDefecto(), archivosLog: env.LOG_TO_FILE ? env.LOG_DIR : false, node: process.version },
    `SIGFAR API escuchando en http://localhost:${env.PORT}/api`,
  );
});

server.on('error', (err) => {
  log.fatal({ err, puerto: env.PORT }, 'No se pudo abrir el puerto (esta ocupado?)');
  void apagar(1);
});

/** Cierre ordenado: deja de aceptar peticiones, cierra la base y vacia los logs antes de salir. */
async function apagar(codigo: number): Promise<void> {
  log.info({ codigo }, 'Cerrando el servidor');
  detenerAlertas();
  const forzar = setTimeout(() => process.exit(codigo || 1), 10_000);
  forzar.unref();
  await new Promise<void>((resolve) => (server.listening ? server.close(() => resolve()) : resolve()));
  await prisma.$disconnect();
  await vaciarLogs();
  process.exit(codigo);
}

registrarManejadoresDeProceso(logger, apagar);
process.on('SIGTERM', () => void apagar(0));
process.on('SIGINT', () => void apagar(0));
