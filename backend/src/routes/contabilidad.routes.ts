import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { crearContabilidadController } from '../controllers/contabilidad.controller.js';
import { autorizar } from '../middlewares/autorizar.js';
import { validate } from '../middlewares/validate.js';
import type { ContabilidadService } from '../services/contabilidad.service.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const entero = z.coerce.number().int().positive();
const idParam = z.object({ id: entero });

const nuevaCuenta = z.object({
  codigo: z.string().trim().min(1).max(20),
  nombre: z.string().trim().min(2).max(120),
  nivel: z.number().int().min(1).max(5),
  tipo: z.enum(['ACTIVO', 'PASIVO', 'PATRIMONIO', 'INGRESO', 'GASTO']),
  padreId: entero.nullable().optional(),
  aceptaMovimiento: z.boolean(),
});

const actualizarCuenta = z.object({
  nombre: z.string().trim().min(2).max(120).optional(),
  estado: z.enum(['ACTIVA', 'INACTIVA']).optional(),
});

const nuevaGestion = z.object({
  anio: z.number().int().min(2000).max(2100),
  fechaInicio: z.string().min(10),
  fechaFin: z.string().min(10),
});

const nuevoComprobante = z.object({
  sucursalId: entero,
  fechaContable: z.string().min(10),
  tipo: z.enum(['INGRESO', 'EGRESO', 'TRASPASO']),
  glosa: z.string().trim().min(3).max(500),
  lineas: z.array(z.object({
    cuentaId: entero,
    debe: z.number().min(0),
    haber: z.number().min(0),
    glosaLinea: z.string().max(200).optional(),
  })).min(2),
});

const presupuestoSchema = z.object({
  gestionId: entero,
  cuentaId: entero,
  sucursalId: entero.nullable().optional(),
  periodo: z.string().min(1).max(20),
  montoPresupuestado: z.number().min(0),
});

const bajaVencimientoSchema = z.object({
  sucursalId: entero,
  notarioNombre: z.string().trim().min(3).max(150),
  notarioNumero: z.string().trim().min(1).max(50),
  motivo: z.string().trim().min(3).max(500),
  lotes: z.array(z.object({
    medicamentoId: entero,
    codigoMedicamento: z.string().trim().min(1),
    nombreMedicamento: z.string().trim().min(1),
    nroLote: z.string().trim().min(1),
    fechaVencimiento: z.string().min(10),
    cantidad: z.number().int().positive(),
    costoUnitario: z.number().positive(),
  })).min(1),
});

const depreciacionSchema = z.object({
  sucursalId: entero,
  periodo: z.string().trim().min(4).max(20),
  valorActivo: z.number().positive().optional(),
});

const filtroSucursalGestionSchema = z.object({
  sucursalId: z.coerce.number().int().positive().optional(),
  gestionId: z.coerce.number().int().positive().optional(),
  formato: z.enum(['json', 'pdf', 'xlsx']).optional(),
});

const filtroLibrosSchema = z.object({
  sucursalId: z.coerce.number().int().positive().optional(),
  gestionId: z.coerce.number().int().positive().optional(),
  formato: z.enum(['json', 'pdf', 'xlsx']).optional(),
});

const filtroComprobantesSchema = z.object({
  sucursalId: z.coerce.number().int().positive().optional(),
  gestionId: z.coerce.number().int().positive().optional(),
  tipo: z.string().trim().optional(),
  fechaInicio: z.string().trim().optional(),
  fechaFin: z.string().trim().optional(),
  limite: z.coerce.number().int().positive().optional(),
});

const filtroGestionOpcionalSchema = z.object({
  gestionId: z.coerce.number().int().positive().optional(),
});

const filtroSimulacionTributariaSchema = z.object({
  sucursalId: z.coerce.number().int().positive().optional(),
  gestionId: z.coerce.number().int().positive().optional(),
  periodo: z.string().trim().optional(),
  ventasBrutas: z.coerce.number().nonnegative().optional(),
  comprasBrutas: z.coerce.number().nonnegative().optional(),
  saldoCreditoAnterior: z.coerce.number().nonnegative().optional(),
  saldoIueDisponible: z.coerce.number().nonnegative().optional(),
});

const filtroPuntoEquilibrioSchema = z.object({
  alquiler: z.coerce.number().nonnegative().optional(),
  sueldos: z.coerce.number().nonnegative().optional(),
  servicios: z.coerce.number().nonnegative().optional(),
  segurosSoftware: z.coerce.number().nonnegative().optional(),
});

const filtroEventosPendientesSchema = z.object({
  estado: z.string().trim().optional(),
});

export const crearContabilidadRouter = (service: ContabilidadService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearContabilidadController(service);

  router.use(autenticar());

  router.get('/cuentas', autorizar('contabilidad:ver'), asyncHandler(c.listarCuentas));
  router.get('/cuentas/:id/movimientos', autorizar('contabilidad:ver'), validate(idParam, 'params'), validate(filtroSucursalGestionSchema, 'query'), asyncHandler(c.movimientosCuenta));
  router.post('/cuentas', autorizar('contabilidad:gestionar'), validate(nuevaCuenta), asyncHandler(c.crearCuenta));
  router.put('/cuentas/:id', autorizar('contabilidad:gestionar'), validate(idParam, 'params'), validate(actualizarCuenta), asyncHandler(c.actualizarCuenta));

  router.get('/gestiones', autorizar('contabilidad:ver'), asyncHandler(c.listarGestiones));
  router.post('/gestiones', autorizar('contabilidad:gestionar'), validate(nuevaGestion), asyncHandler(c.crearGestion));
  router.post('/gestiones/:id/cerrar', autorizar('contabilidad:gestionar'), validate(idParam, 'params'), asyncHandler(c.cerrarGestion));

  router.get('/comprobantes', autorizar('contabilidad:ver'), validate(filtroComprobantesSchema, 'query'), asyncHandler(c.listarComprobantes));
  router.get('/comprobantes/:id', autorizar('contabilidad:ver'), validate(idParam, 'params'), asyncHandler(c.obtenerComprobante));
  router.post('/comprobantes', autorizar('contabilidad:gestionar'), validate(nuevoComprobante), asyncHandler(c.crearComprobante));

  router.get('/libro-diario', autorizar('contabilidad:ver'), validate(filtroLibrosSchema, 'query'), asyncHandler(c.libroDiario));
  router.get('/libro-mayor', autorizar('contabilidad:ver'), validate(filtroLibrosSchema, 'query'), asyncHandler(c.libroMayor));
  router.get('/balance-comprobacion', autorizar('contabilidad:ver'), validate(filtroLibrosSchema, 'query'), asyncHandler(c.balanceComprobacion));
  router.get('/balance-general', autorizar('contabilidad:ver'), validate(filtroSucursalGestionSchema, 'query'), asyncHandler(c.balanceGeneral));
  router.get('/estado-resultados', autorizar('contabilidad:ver'), validate(filtroSucursalGestionSchema, 'query'), asyncHandler(c.estadoResultados));
  router.get('/flujo-caja', autorizar('contabilidad:ver'), validate(filtroSucursalGestionSchema, 'query'), asyncHandler(c.flujoCaja));

  router.get('/presupuesto', autorizar('contabilidad:ver'), validate(filtroGestionOpcionalSchema, 'query'), asyncHandler(c.presupuestos));
  router.post('/presupuesto', autorizar('contabilidad:gestionar'), validate(presupuestoSchema), asyncHandler(c.guardarPresupuesto));
  router.get('/ejecucion', autorizar('contabilidad:ver'), validate(filtroGestionOpcionalSchema, 'query'), asyncHandler(c.ejecucionPresupuesto));
  router.get('/indicadores', autorizar('contabilidad:ver'), validate(filtroSucursalGestionSchema, 'query'), asyncHandler(c.indicadores));
  router.get('/tributaria/simulacion', autorizar('contabilidad:ver'), validate(filtroSimulacionTributariaSchema, 'query'), asyncHandler(c.simulacionTributaria));
  router.get('/finanzas/punto-equilibrio', autorizar('contabilidad:ver'), validate(filtroPuntoEquilibrioSchema, 'query'), asyncHandler(c.puntoEquilibrio));
  router.get('/finanzas/dupont-ccc', autorizar('contabilidad:ver'), validate(filtroSucursalGestionSchema, 'query'), asyncHandler(c.dupontYCCC));
  router.post('/bajas-vencimiento', autorizar('contabilidad:gestionar'), validate(bajaVencimientoSchema), asyncHandler(c.procesarBajaVencimiento));
  router.post('/depreciacion-mensual', autorizar('contabilidad:gestionar'), validate(depreciacionSchema), asyncHandler(c.procesarDepreciacionMensual));
  router.get('/eventos-pendientes', autorizar('contabilidad:ver'), validate(filtroEventosPendientesSchema, 'query'), asyncHandler(c.eventosPendientes));
  router.post('/eventos-pendientes/reprocesar', autorizar('contabilidad:gestionar'), asyncHandler(c.reprocesarEventos));

  return router;
};
