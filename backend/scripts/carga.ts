import { env } from '../src/config/env.js';
import { prisma } from '../src/database/prisma.js';
import { TokenService } from '../src/services/token.service.js';
import { crearApp } from '../src/app.js';
import { loggerDe } from '../src/config/logger.js';
import { crearSucursalRepository } from '../src/repositories/sucursal.repository.js';
import { crearUsuarioRepository } from '../src/repositories/usuario.repository.js';
import { crearRolRepository } from '../src/repositories/rol.repository.js';
import { crearBitacoraRepository } from '../src/repositories/bitacora.repository.js';
import { crearSaludRepository } from '../src/repositories/salud.repository.js';
import { crearMedicamentoRepository } from '../src/repositories/medicamento.repository.js';
import { crearInventarioRepository } from '../src/repositories/inventario.repository.js';
import { crearTransferenciaRepository } from '../src/repositories/transferencia.repository.js';
import { crearAlertaRepository } from '../src/repositories/alerta.repository.js';
import { crearProveedorRepository } from '../src/repositories/proveedor.repository.js';
import { crearOrdenCompraRepository } from '../src/repositories/ordenCompra.repository.js';
import { crearVentaRepository } from '../src/repositories/venta.repository.js';
import { crearContabilidadRepository } from '../src/repositories/contabilidad.repository.js';
import { crearReportesRepository } from '../src/repositories/reportes.repository.js';
import { crearNotificacionRepository } from '../src/repositories/notificacion.repository.js';
import { crearBiometriaRepository } from '../src/repositories/biometria.repository.js';
import { crearRespaldoRepository } from '../src/repositories/respaldo.repository.js';
import { SucursalService } from '../src/services/sucursal.service.js';
import { AuthService } from '../src/services/auth.service.js';
import { UsuarioService } from '../src/services/usuario.service.js';
import { RolService } from '../src/services/rol.service.js';
import { BitacoraService } from '../src/services/bitacora.service.js';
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
import { VentaService } from '../src/services/venta.service.js';
import { ContabilidadService } from '../src/services/contabilidad.service.js';
import { ReportesService } from '../src/services/reportes.service.js';
import { NotificacionService } from '../src/services/notificacion.service.js';
import { BiometriaService } from '../src/services/biometria.service.js';
import { RespaldoService } from '../src/services/respaldo.service.js';
import { crearBusEventos } from '../src/shared/eventos.js';
import { crearFirmador } from '../src/shared/firma.js';
import type { Server } from 'http';

interface EstadisticasCarga {
  totalPeticiones: number;
  exitosas: number;
  fallidas: number;
  tasaErrorPorcentaje: number;
  duracionTotalMs: number;
  throughputRps: number;
  latencias: {
    minMs: number;
    maxMs: number;
    promedioMs: number;
    medianaMs: number;
    p90Ms: number;
    p95Ms: number;
    p99Ms: number;
  };
}

const calcularPercentil = (ordenados: number[], p: number): number => {
  if (ordenados.length === 0) return 0;
  const indice = Math.ceil((p / 100) * ordenados.length) - 1;
  return ordenados[Math.max(0, Math.min(indice, ordenados.length - 1))] ?? 0;
};

const armarEstadisticas = (muestras: number[], fallidas: number, totalMs: number): EstadisticasCarga => {
  const ordenados = [...muestras].sort((a, b) => a - b);
  const total = muestras.length;
  const suma = muestras.reduce((acc, v) => acc + v, 0);
  const promedio = total > 0 ? suma / total : 0;
  const throughput = totalMs > 0 ? (total / totalMs) * 1000 : 0;

  return {
    totalPeticiones: total,
    exitosas: total - fallidas,
    fallidas,
    tasaErrorPorcentaje: total > 0 ? (fallidas / total) * 100 : 0,
    duracionTotalMs: Math.round(totalMs),
    throughputRps: Math.round(throughput * 10) / 10,
    latencias: {
      minMs: Math.round((ordenados[0] ?? 0) * 100) / 100,
      maxMs: Math.round((ordenados[ordenados.length - 1] ?? 0) * 100) / 100,
      promedioMs: Math.round(promedio * 100) / 100,
      medianaMs: Math.round(calcularPercentil(ordenados, 50) * 100) / 100,
      p90Ms: Math.round(calcularPercentil(ordenados, 90) * 100) / 100,
      p95Ms: Math.round(calcularPercentil(ordenados, 95) * 100) / 100,
      p99Ms: Math.round(calcularPercentil(ordenados, 99) * 100) / 100,
    },
  };
};

const inicializarServidor = async (): Promise<{ server: Server; puerto: number; token: string }> => {
  const log = loggerDe('carga');
  const sucursales = crearSucursalRepository(prisma);
  const usuarios = crearUsuarioRepository(prisma);
  const roles = crearRolRepository(prisma);
  const tokens = new TokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN);
  const bitacora = new BitacoraService(crearBitacoraRepository(prisma));
  const medicamentos = crearMedicamentoRepository(prisma);
  const lotes = crearInventarioRepository(prisma);
  const proveedores = crearProveedorRepository(prisma);
  const ordenes = crearOrdenCompraRepository(prisma);

  const inventario = new InventarioService({ lotes, medicamentos, sucursales, bitacora, log });
  const eventos = crearBusEventos(log);
  const contabilidad = new ContabilidadService({
    contabilidad: crearContabilidadRepository(prisma),
    sucursales,
    bitacora,
    log,
  });

  const app = crearApp({
    tokens,
    bitacora,
    sucursal: new SucursalService(sucursales),
    auth: new AuthService(usuarios, tokens, bitacora),
    usuario: new UsuarioService(usuarios, roles, sucursales, bitacora),
    rol: new RolService(roles, bitacora),
    salud: new SaludService(crearSaludRepository(prisma)),
    logCliente: new LogClienteService(log),
    medicamento: new MedicamentoService({ medicamentos, bitacora }),
    inventario,
    transferencia: new TransferenciaService({
      transferencias: crearTransferenciaRepository(prisma), lotes, medicamentos, sucursales, bitacora,
      firmador: crearFirmador(env.JWT_SECRET), log,
    }),
    alerta: new AlertaService({ alertas: crearAlertaRepository(prisma), lotes, bitacora, log }),
    proveedor: new ProveedorService({ proveedores, bitacora }),
    ordenCompra: new OrdenCompraService({ ordenes, proveedores, medicamentos, sucursales, inventario, bitacora, eventos, log }),
    reposicion: new ReposicionService({ medicamentos, lotes, sucursales, ordenes }),
    precio: new PrecioService({ medicamentos, lotes, bitacora, log }),
    venta: new VentaService({ ventas: crearVentaRepository(prisma), lotes, medicamentos, bitacora, eventos, log }),
    contabilidad,
    reportes: new ReportesService({ reportes: crearReportesRepository(prisma), log }),
    notificacion: new NotificacionService({ notificaciones: crearNotificacionRepository(prisma), log }),
    biometria: new BiometriaService({ biometria: crearBiometriaRepository(prisma), bitacora, log }),
    respaldo: new RespaldoService({ respaldos: crearRespaldoRepository(prisma), bitacora, log }),
  });

  const admin = await prisma.usuario.findFirst({ where: { rol: { nombre: 'ADMINISTRADOR' } } });
  const token = tokens.emitir(admin?.id ?? 1, 'acceso');

  const server = app.listen(0);
  const address = server.address();
  const puerto = typeof address === 'object' && address ? address.port : 3000;

  return { server, puerto, token };
};

const ejecutarPeticion = async (url: string, token: string): Promise<{ tiempoMs: number; ok: boolean }> => {
  const inicio = performance.now();
  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    const tiempoMs = performance.now() - inicio;
    return { tiempoMs, ok: res.ok };
  } catch {
    return { tiempoMs: performance.now() - inicio, ok: false };
  }
};

export const ejecutarBenchmark = async (concurrencia = 100, repeticionesPorUsuario = 3): Promise<EstadisticasCarga> => {
  const { server, puerto, token } = await inicializarServidor();
  const baseUrl = `http://127.0.0.1:${puerto}/api`;

  const rutasPrueba = [
    `${baseUrl}/health`,
    `${baseUrl}/medicamentos`,
    `${baseUrl}/inventario?sucursalId=1`,
    `${baseUrl}/lotes/semaforo?sucursalId=1`,
    `${baseUrl}/reportes/indicadores`,
    `${baseUrl}/contabilidad/libro-diario?sucursalId=1`,
  ];

  console.log(`\n======================================================`);
  console.log(`[SIGFAR BENCHMARK] Iniciando prueba de carga CP-08 / RNF-01`);
  console.log(`Concurrencia: ${concurrencia} usuarios simultáneos`);
  console.log(`Peticiones por usuario: ${repeticionesPorUsuario}`);
  console.log(`Total peticiones estimadas: ${concurrencia * repeticionesPorUsuario}`);
  console.log(`Puerto de prueba efímero: ${puerto}`);
  console.log(`======================================================\n`);

  const inicioTotal = performance.now();
  const latencias: number[] = [];
  let fallos = 0;

  const tareasUsuarios = Array.from({ length: concurrencia }, async (_, usuarioIdx) => {
    for (let r = 0; r < repeticionesPorUsuario; r++) {
      const ruta = rutasPrueba[(usuarioIdx + r) % rutasPrueba.length]!;
      const resultado = await ejecutarPeticion(ruta, token);
      latencias.push(resultado.tiempoMs);
      if (!resultado.ok) fallos++;
    }
  });

  await Promise.all(tareasUsuarios);
  const finTotal = performance.now();

  server.close();
  await prisma.$disconnect();

  const estadisticas = armarEstadisticas(latencias, fallos, finTotal - inicioTotal);

  console.log(`--- RESULTADOS MEDIDOS DE CARGA ---`);
  console.log(`Total de peticiones procesadas: ${estadisticas.totalPeticiones}`);
  console.log(`Exitosas: ${estadisticas.exitosas} | Fallidas: ${estadisticas.fallidas} (${estadisticas.tasaErrorPorcentaje}%)`);
  console.log(`Tiempo total de ejecución: ${estadisticas.duracionTotalMs} ms`);
  console.log(`Throughput: ${estadisticas.throughputRps} peticiones/seg`);
  console.log(`Latencia mínima: ${estadisticas.latencias.minMs} ms`);
  console.log(`Latencia promedio: ${estadisticas.latencias.promedioMs} ms`);
  console.log(`Latencia mediana (p50): ${estadisticas.latencias.medianaMs} ms`);
  console.log(`Latencia p90: ${estadisticas.latencias.p90Ms} ms`);
  console.log(`Latencia p95 (Meta < 2000 ms): ${estadisticas.latencias.p95Ms} ms [${estadisticas.latencias.p95Ms < 2000 ? 'CUMPLE RNF-01' : 'FALLA'}]`);
  console.log(`Latencia p99: ${estadisticas.latencias.p99Ms} ms`);
  console.log(`Latencia máxima: ${estadisticas.latencias.maxMs} ms`);
  console.log(`======================================================\n`);

  return estadisticas;
};

// Ejecución directa si se invoca desde CLI
if (process.argv[1]?.endsWith('carga.ts')) {
  ejecutarBenchmark(100, 3)
    .then((stats) => {
      if (stats.latencias.p95Ms >= 2000 || stats.tasaErrorPorcentaje > 1) {
        process.exit(1);
      }
      process.exit(0);
    })
    .catch((err) => {
      console.error('Error durante la prueba de carga:', err);
      process.exit(1);
    });
}
