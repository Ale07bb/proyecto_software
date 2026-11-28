import { Router } from 'express';
import { crearSucursalRouter } from './sucursal.routes.js';
import { crearAuthRouter } from './auth.routes.js';
import { crearUsuarioRouter } from './usuario.routes.js';
import { crearRolRouter } from './rol.routes.js';
import { crearBitacoraRouter } from './bitacora.routes.js';
import { crearSaludRouter } from './salud.routes.js';
import { crearMedicamentoRouter } from './medicamento.routes.js';
import { crearInventarioRouter } from './inventario.routes.js';
import { crearTransferenciaRouter } from './transferencia.routes.js';
import { crearAlertaRouter } from './alerta.routes.js';
import { crearProveedorRouter } from './proveedor.routes.js';
import { crearOrdenCompraRouter } from './ordenCompra.routes.js';
import { crearAbastecimientoRouter } from './abastecimiento.routes.js';
import { crearVentaRouter } from './venta.routes.js';
import { crearContabilidadRouter } from './contabilidad.routes.js';
import { crearLogClienteRouter } from './logCliente.routes.js';
import { crearReportesRouter } from './reportes.routes.js';
import { crearNotificacionRouter } from './notificacion.routes.js';
import { crearBiometriaRouter } from './biometria.routes.js';
import { crearRespaldoRouter } from './respaldo.routes.js';
import { crearDescargasRouter } from './descargas.routes.js';
import { crearAutenticar } from '../middlewares/autenticar.js';
import type { SucursalService } from '../services/sucursal.service.js';
import type { AuthService } from '../services/auth.service.js';
import type { UsuarioService } from '../services/usuario.service.js';
import type { RolService } from '../services/rol.service.js';
import type { BitacoraService } from '../services/bitacora.service.js';
import type { TokenService } from '../services/token.service.js';
import type { SaludService } from '../services/salud.service.js';
import type { MedicamentoService } from '../services/medicamento.service.js';
import type { InventarioService } from '../services/inventario.service.js';
import type { TransferenciaService } from '../services/transferencia.service.js';
import type { AlertaService } from '../services/alerta.service.js';
import type { ProveedorService } from '../services/proveedor.service.js';
import type { OrdenCompraService } from '../services/ordenCompra.service.js';
import type { ReposicionService } from '../services/reposicion.service.js';
import type { PrecioService } from '../services/precio.service.js';
import type { VentaService } from '../services/venta.service.js';
import type { ContabilidadService } from '../services/contabilidad.service.js';
import type { LogClienteService } from '../services/logCliente.service.js';
import type { ReportesService } from '../services/reportes.service.js';
import type { NotificacionService } from '../services/notificacion.service.js';
import type { BiometriaService } from '../services/biometria.service.js';
import type { RespaldoService } from '../services/respaldo.service.js';

/** Servicios que necesita la API. Se inyectan para poder probar la API con repositorios falsos. */
export interface Servicios {
  tokens: TokenService;
  sucursal: SucursalService;
  auth: AuthService;
  usuario: UsuarioService;
  rol: RolService;
  bitacora: BitacoraService;
  salud: SaludService;
  medicamento: MedicamentoService;
  inventario: InventarioService;
  transferencia: TransferenciaService;
  alerta: AlertaService;
  proveedor: ProveedorService;
  ordenCompra: OrdenCompraService;
  reposicion: ReposicionService;
  precio: PrecioService;
  venta: VentaService;
  contabilidad: ContabilidadService;
  logCliente: LogClienteService;
  reportes: ReportesService;
  notificacion: NotificacionService;
  biometria: BiometriaService;
  respaldo: RespaldoService;
}

export const crearApiRouter = (s: Servicios) => {
  const api = Router();
  const autenticar = crearAutenticar(s.tokens, s.auth);

  api.use('/health', crearSaludRouter(s.salud));
  api.use('/logs', crearLogClienteRouter(s.logCliente));
  api.use('/auth', crearAuthRouter(s.auth, s.bitacora, autenticar));
  // Las sucursales las necesita cualquier usuario autenticado (formularios y selectores).
  api.use('/sucursales', autenticar(), crearSucursalRouter(s.sucursal));
  api.use('/usuarios', crearUsuarioRouter(s.usuario, autenticar));
  api.use('/roles', crearRolRouter(s.rol, autenticar));
  api.use('/bitacora', crearBitacoraRouter(s.bitacora, autenticar));
  // Lote A3: catalogo, inventario, transferencias y alertas.
  api.use('/medicamentos', crearMedicamentoRouter(s.medicamento, autenticar));
  api.use(crearInventarioRouter(s.inventario, autenticar)); // /lotes, /inventario, /kardex, /stock-minimo
  api.use('/transferencias', crearTransferenciaRouter(s.transferencia, autenticar));
  api.use('/alertas', crearAlertaRouter(s.alerta, autenticar));
  // Lote A4: proveedores, ordenes de compra, reposicion sugerida y precios con margen.
  api.use('/proveedores', crearProveedorRouter(s.proveedor, autenticar));
  api.use('/ordenes-compra', crearOrdenCompraRouter(s.ordenCompra, autenticar));
  api.use(crearAbastecimientoRouter(s.reposicion, s.precio, autenticar)); // /reposicion/sugerida, /precios, /medicamentos/:id/precio
  // Lote A5: punto de venta.
  api.use('/ventas', crearVentaRouter(s.venta, autenticar));
  // Lote A6: sistema contable web.
  api.use('/contabilidad', crearContabilidadRouter(s.contabilidad, autenticar));
  // Lote A7: reportes, indicadores, notificaciones, biometria y respaldos.
  api.use('/reportes', crearReportesRouter(s.reportes, autenticar));
  api.use('/indicadores', crearReportesRouter(s.reportes, autenticar));
  api.use('/notificaciones', crearNotificacionRouter(s.notificacion, autenticar));
  api.use('/biometria', crearBiometriaRouter(s.biometria, autenticar));
  api.use('/respaldos', crearRespaldoRouter(s.respaldo, autenticar));
  api.use('/descargas', crearDescargasRouter(autenticar));
  return api;
};
