import bcrypt from 'bcryptjs';
import { crearApp } from '../src/app.js';
import type { BitacoraRepository, EntradaBitacora } from '../src/repositories/bitacora.repository.js';
import type { RolDTO, RolRepository } from '../src/repositories/rol.repository.js';
import type { SucursalDTO, SucursalRepository } from '../src/repositories/sucursal.repository.js';
import { aPublico, type UsuarioRepository, type UsuarioSeguro } from '../src/repositories/usuario.repository.js';
import { AuthService } from '../src/services/auth.service.js';
import { BitacoraService } from '../src/services/bitacora.service.js';
import { RolService } from '../src/services/rol.service.js';
import { SucursalService } from '../src/services/sucursal.service.js';
import { TokenService } from '../src/services/token.service.js';
import { UsuarioService } from '../src/services/usuario.service.js';
import { SaludService } from '../src/services/salud.service.js';
import { LogClienteService } from '../src/services/logCliente.service.js';
import { MedicamentoService } from '../src/services/medicamento.service.js';
import { InventarioService } from '../src/services/inventario.service.js';
import { TransferenciaService } from '../src/services/transferencia.service.js';
import { AlertaService } from '../src/services/alerta.service.js';
import { ProveedorService } from '../src/services/proveedor.service.js';
import { OrdenCompraService } from '../src/services/ordenCompra.service.js';
import { ReposicionService } from '../src/services/reposicion.service.js';
import { PrecioService } from '../src/services/precio.service.js';
import { crearBusEventos } from '../src/shared/eventos.js';
import { crearMundoCompras } from './fakes-compras.js';
import { crearMundoVentas } from './fakes-ventas.js';
import { crearMundoContabilidad } from './fakes-contabilidad.js';
import { VentaService } from '../src/services/venta.service.js';
import { ContabilidadService } from '../src/services/contabilidad.service.js';
import { ReportesService } from '../src/services/reportes.service.js';
import { NotificacionService } from '../src/services/notificacion.service.js';
import { BiometriaService } from '../src/services/biometria.service.js';
import { RespaldoService } from '../src/services/respaldo.service.js';
import type { ReportesRepository } from '../src/repositories/reportes.repository.js';
import type { NotificacionRepository } from '../src/repositories/notificacion.repository.js';
import type { BiometriaRepository } from '../src/repositories/biometria.repository.js';
import type { RespaldoRepository } from '../src/repositories/respaldo.repository.js';
import { crearFirmador } from '../src/shared/firma.js';
import { crearMundoInventario } from './fakes-inventario.js';
import type { Logger } from 'pino';
import pino from 'pino';
import { NOMBRES_ROL, PERMISOS_POR_ROL } from '../src/shared/permisos.js';

export const CLAVE = 'Clave#Segura2026';

export const sucursales: SucursalDTO[] = [
  { id: 1, nombre: 'Equipetrol', ciudad: 'Santa Cruz de la Sierra', direccion: 'Av. San Martin', telefono: '33000001', estado: 'ACTIVA' },
  { id: 2, nombre: 'Calacoto', ciudad: 'La Paz', direccion: 'Calle 21', telefono: '22000001', estado: 'ACTIVA' },
];

export const roles: RolDTO[] = NOMBRES_ROL.map((nombre, i) => ({
  id: i + 1,
  nombre,
  descripcion: nombre,
  permisos: [...PERMISOS_POR_ROL[nombre]],
}));

/** Relojes y repositorios en memoria: las pruebas no necesitan base de datos. */
export function montar(ahora: () => Date = () => new Date(), opciones: { baseCaida?: boolean } = {}) {
  // Logger de pruebas: guarda cada linea en memoria para poder comprobar que se registra (y que no se filtran secretos).
  const lineasLog: Record<string, unknown>[] = [];
  const logger: Logger = pino({ level: 'trace' }, { write: (linea: string) => void lineasLog.push(JSON.parse(linea) as Record<string, unknown>) });

  const mapaUsuarios = new Map<number, UsuarioSeguro>();
  const registros: EntradaBitacora[] = [];
  let seq = 0;
  const rolesMem = roles.map((r) => ({ ...r, permisos: [...r.permisos] }));
  const hash = bcrypt.hashSync(CLAVE, 4);

  const agregarUsuario = (rol: (typeof NOMBRES_ROL)[number], email: string, extra: Partial<UsuarioSeguro> = {}) => {
    const r = rolesMem.find((x) => x.nombre === rol)!;
    const u: UsuarioSeguro = {
      id: ++seq, nombre: `Usuario ${rol}`, email, estado: 'ACTIVO', sucursalId: 1, sucursalNombre: 'Equipetrol',
      rolId: r.id, rol: rol, permisos: r.permisos, totpActivo: false, passwordHash: hash,
      intentosFallidos: 0, bloqueadoHasta: null, totpSecreto: null, ...extra,
    };
    mapaUsuarios.set(u.id, u);
    return u;
  };

  const repoUsuarios: UsuarioRepository = {
    buscarPorEmail: async (e) => [...mapaUsuarios.values()].find((u) => u.email === e) ?? null,
    buscarPorId: async (id) => mapaUsuarios.get(id) ?? null,
    listar: async (f) => [...mapaUsuarios.values()].filter((u) => !f.rolId || u.rolId === f.rolId).map(aPublico),
    crear: async (d) => {
      const r = rolesMem.find((x) => x.id === d.rolId)!;
      const s = sucursales.find((x) => x.id === d.sucursalId)!;
      const u: UsuarioSeguro = {
        id: ++seq, nombre: d.nombre, email: d.email, estado: 'ACTIVO', sucursalId: s.id, sucursalNombre: s.nombre,
        rolId: r.id, rol: r.nombre, permisos: r.permisos, totpActivo: false, passwordHash: d.passwordHash,
        intentosFallidos: 0, bloqueadoHasta: null, totpSecreto: null,
      };
      mapaUsuarios.set(u.id, u);
      return u;
    },
    actualizar: async (id, c) => {
      const u = mapaUsuarios.get(id)!;
      const rol = c.rolId ? rolesMem.find((x) => x.id === c.rolId)! : null;
      Object.assign(u, c, rol ? { rol: rol.nombre, permisos: rol.permisos } : {});
      return u;
    },
    registrarFallo: async (id, intentos, bloqueadoHasta) => {
      Object.assign(mapaUsuarios.get(id)!, { intentosFallidos: intentos, bloqueadoHasta });
    },
    registrarExito: async (id) => {
      Object.assign(mapaUsuarios.get(id)!, { intentosFallidos: 0, bloqueadoHasta: null });
    },
    guardarTotp: async (id, secreto, activo) => {
      Object.assign(mapaUsuarios.get(id)!, { totpSecreto: secreto, totpActivo: activo });
    },
  };

  const repoRoles: RolRepository = {
    listar: async () => rolesMem,
    buscarPorId: async (id) => rolesMem.find((r) => r.id === id) ?? null,
    actualizarPermisos: async (id, permisos) => {
      const r = rolesMem.find((x) => x.id === id)!;
      r.permisos = permisos;
      return r;
    },
  };
  const repoSucursales: SucursalRepository = {
    listar: async () => sucursales,
    buscarPorId: async (id) => sucursales.find((s) => s.id === id) ?? null,
  };
  const repoBitacora: BitacoraRepository = {
    crear: async (e) => {
      registros.push(e);
    },
    listar: async (f) => ({ total: registros.length, pagina: f.pagina, tamano: f.tamano, registros: [] }),
  };

  const tokens = new TokenService('secreto-solo-para-pruebas-con-32-caracteres-o-mas', '1h');
  const bitacora = new BitacoraService(repoBitacora);
  const auth = new AuthService(repoUsuarios, tokens, bitacora, ahora);
  const mundo = crearMundoInventario(sucursales);
  const firmador = crearFirmador('secreto-solo-para-pruebas-con-32-caracteres-o-mas');
  const dep = { bitacora, log: logger, ahora };
  const inventario = new InventarioService({ lotes: mundo.repoInventario, medicamentos: mundo.repoMedicamentos, sucursales: repoSucursales, ...dep });
  const alerta = new AlertaService({ alertas: mundo.repoAlertas, lotes: mundo.repoInventario, ...dep });
  const compras = crearMundoCompras(mundo, sucursales);
  const eventos = crearBusEventos(logger);
  const ventas = crearMundoVentas(mundo, sucursales);
  const contabilidadMundo = crearMundoContabilidad(sucursales);
  const contabilidad = new ContabilidadService({
    contabilidad: contabilidadMundo.repoContabilidad,
    sucursales: repoSucursales,
    bitacora,
    log: logger,
  });

  const eventosRecibidos: Parameters<Parameters<typeof eventos.suscribir<'compra.recibida'>>[1]>[0][] = [];
  eventos.suscribir('compra.recibida', async (e) => {
    eventosRecibidos.push(e);
    await contabilidad.procesarEventoCompra(e);
  });
  const eventosVenta: { tipo: string; evento: Parameters<Parameters<typeof eventos.suscribir<'venta.confirmada'>>[1]>[0] }[] = [];
  eventos.suscribir('venta.confirmada', async (evento) => {
    eventosVenta.push({ tipo: 'confirmada', evento });
    await contabilidad.procesarEventoVenta(evento);
  });
  eventos.suscribir('venta.anulada', async (evento) => {
    eventosVenta.push({ tipo: 'anulada', evento });
    await contabilidad.procesarEventoAnulacionVenta(evento);
  });
  const repoReportesFalso: ReportesRepository = {
    obtenerVentas: async () => [],
    obtenerRotacion: async () => [],
    obtenerComprasProveedores: async () => [],
    obtenerInventarioMensual: async () => [],
    obtenerDatosFiscales: async () => ({ ventas: [], compras: [] }),
    obtenerDatosKpis: async () => ({ ventas: [], inventario: { stockActual: 100, costoTotal: 1000, vencidos: 0 }, totalCompras: 0, alertasActivas: 0 }),
  };
  const repoNotificacionesFalso: NotificacionRepository = {
    crear: async (d) => ({ id: 1, canal: d.canal, destino: d.destino, asunto: d.asunto, mensaje: d.mensaje, estado: d.estado ?? 'ENVIADO', creadaEn: new Date().toISOString(), usuarioId: d.usuarioId ?? null, sucursalId: d.sucursalId ?? null }),
    listar: async () => [],
    contarPorEstado: async () => ({ ENVIADO: 1, SIMULADO: 0 }),
  };
  const repoBiometriaFalso: BiometriaRepository = {
    crearCredencial: async (d) => ({ id: 1, usuarioId: d.usuarioId, credentialId: d.credentialId, publicKey: d.publicKey, counter: 0, dispositivo: d.dispositivo ?? null, creadaEn: new Date().toISOString(), ultimoUso: null }),
    buscarCredencialPorId: async () => null,
    buscarCredencialPorUsuario: async () => null,
    actualizarUsoCredencial: async () => {},
    registrarAcceso: async (d) => ({ id: 1, usuarioId: d.usuarioId, sucursalId: d.sucursalId, fechaHora: new Date().toISOString(), operacion: d.operacion, resultado: d.resultado }),
    listarAccesos: async () => [],
  };
  const repoRespaldoFalso: RespaldoRepository = {
    crear: async (d) => ({ id: 1, archivo: d.archivo, tamanioBytes: d.tamanioBytes, tipo: d.tipo ?? 'COMPLETO', estado: d.estado ?? 'EXITOSO', checksum: d.checksum ?? null, creadoPor: d.creadoPor ?? null, fechaCreacion: new Date().toISOString(), expiraEn: null }),
    listar: async () => [],
    buscarPorId: async () => null,
    actualizarEstado: async () => {},
    eliminarExpirados: async () => 0,
  };

  const app = crearApp({
    tokens,
    bitacora,
    sucursal: new SucursalService(repoSucursales),
    auth,
    usuario: new UsuarioService(repoUsuarios, repoRoles, repoSucursales, bitacora),
    rol: new RolService(repoRoles, bitacora),
    salud: new SaludService({ hacerPing: async () => { if (opciones.baseCaida) throw new Error('conexion rechazada'); } }, ahora),
    logCliente: new LogClienteService(logger),
    medicamento: new MedicamentoService({ medicamentos: mundo.repoMedicamentos, bitacora }),
    inventario,
    transferencia: new TransferenciaService({
      transferencias: mundo.repoTransferencias, lotes: mundo.repoInventario, medicamentos: mundo.repoMedicamentos, sucursales: repoSucursales, firmador, ...dep,
    }),
    alerta,
    proveedor: new ProveedorService({ proveedores: compras.repoProveedores, bitacora }),
    ordenCompra: new OrdenCompraService({ ordenes: compras.repoOrdenes, proveedores: compras.repoProveedores, medicamentos: mundo.repoMedicamentos, sucursales: repoSucursales, inventario, eventos, ...dep }),
    reposicion: new ReposicionService({ medicamentos: mundo.repoMedicamentos, lotes: mundo.repoInventario, sucursales: repoSucursales, ordenes: compras.repoOrdenes, ahora }),
    precio: new PrecioService({ medicamentos: mundo.repoMedicamentos, lotes: mundo.repoInventario, bitacora, log: logger }),
    venta: new VentaService({ ventas: ventas.repoVentas, lotes: mundo.repoInventario, medicamentos: mundo.repoMedicamentos, eventos, ...dep }),
    contabilidad,
    reportes: new ReportesService({ reportes: repoReportesFalso, log: logger }),
    notificacion: new NotificacionService({ notificaciones: repoNotificacionesFalso, log: logger }),
    biometria: new BiometriaService({ biometria: repoBiometriaFalso, bitacora, log: logger }),
    respaldo: new RespaldoService({ respaldos: repoRespaldoFalso, bitacora, log: logger }),
  }, logger);

  return { app, lineasLog, mundo, compras, ventas, contabilidadMundo, contabilidad, eventosVenta, eventosRecibidos, auth, tokens, bitacora, registros, agregarUsuario, mapaUsuarios, rolesMem };
}
