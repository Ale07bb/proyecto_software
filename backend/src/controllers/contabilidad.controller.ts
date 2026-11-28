import type { Request, Response } from 'express';
import type { ContabilidadService } from '../services/contabilidad.service.js';
import type { FormatoExportacion } from '../services/contabilidad.exportador.js';
import { contextoDe } from '../shared/contextoHttp.js';
import { guardarCopiaLocal } from '../utils/archivo-local.js';

const aNumeroOpcional = (val: unknown): number | undefined =>
  val !== undefined && val !== '' && !Number.isNaN(Number(val)) ? Number(val) : undefined;

const responderLibro = (res: Response, resultado: unknown): void => {
  if (resultado && typeof resultado === 'object' && 'tipoMime' in resultado && 'contenido' in resultado) {
    const exp = resultado as { tipoMime: string; nombreArchivo: string; contenido: string | Buffer };
    const rutaLocal = guardarCopiaLocal('contabilidad', exp.nombreArchivo, exp.contenido);
    res.setHeader('Content-Type', exp.tipoMime);
    res.setHeader('Content-Disposition', `attachment; filename="${exp.nombreArchivo}"`);
    res.setHeader('X-Archivo-Local', rutaLocal);
    res.send(exp.contenido);
    return;
  }
  res.json(resultado);
};

const crearCuentasYGestionesController = (service: ContabilidadService) => ({
  listarCuentas: async (_req: Request, res: Response) => {
    res.json(await service.listarCuentas());
  },
  crearCuenta: async (req: Request, res: Response) => {
    const ctx = contextoDe(req);
    res.status(201).json(await service.crearCuenta(req.body, ctx.usuarioId ?? undefined));
  },
  actualizarCuenta: async (req: Request, res: Response) => {
    const ctx = contextoDe(req);
    res.json(await service.actualizarCuenta(Number(req.params.id), req.body, ctx.usuarioId ?? undefined));
  },
  movimientosCuenta: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: unknown; gestionId?: unknown };
    res.json(await service.obtenerMovimientosCuenta(Number(req.params.id), {
      sucursalId: aNumeroOpcional(q.sucursalId),
      gestionId: aNumeroOpcional(q.gestionId),
    }));
  },
  listarGestiones: async (_req: Request, res: Response) => {
    res.json(await service.listarGestiones());
  },
  crearGestion: async (req: Request, res: Response) => {
    const ctx = contextoDe(req);
    res.status(201).json(await service.crearGestion(req.body, ctx.usuarioId ?? undefined));
  },
  cerrarGestion: async (req: Request, res: Response) => {
    const ctx = contextoDe(req);
    res.json(await service.cerrarGestion(Number(req.params.id), ctx.usuarioId || 1));
  },
});

const crearComprobantesYLibrosController = (service: ContabilidadService) => ({
  crearComprobante: async (req: Request, res: Response) => {
    const ctx = contextoDe(req);
    res.status(201).json(await service.crearComprobante(req.body, ctx.usuarioId ?? undefined));
  },
  obtenerComprobante: async (req: Request, res: Response) => {
    res.json(await service.buscarComprobantePorId(Number(req.params.id)));
  },
  listarComprobantes: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: string; gestionId?: string; tipo?: string; fechaInicio?: string; fechaFin?: string };
    res.json(await service.listarComprobantes({
      sucursalId: q.sucursalId ? Number(q.sucursalId) : undefined,
      gestionId: q.gestionId ? Number(q.gestionId) : undefined,
      tipo: q.tipo,
      fechaInicio: q.fechaInicio ? new Date(q.fechaInicio) : undefined,
      fechaFin: q.fechaFin ? new Date(q.fechaFin) : undefined,
    }));
  },
  libroDiario: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: string; gestionId?: string; formato?: FormatoExportacion };
    const r = await service.obtenerLibroDiario({
      sucursalId: q.sucursalId ? Number(q.sucursalId) : undefined,
      gestionId: q.gestionId ? Number(q.gestionId) : undefined,
    }, q.formato ?? 'json');
    responderLibro(res, r);
  },
  libroMayor: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: string; gestionId?: string; formato?: FormatoExportacion };
    const r = await service.obtenerLibroMayor({
      sucursalId: q.sucursalId ? Number(q.sucursalId) : undefined,
      gestionId: q.gestionId ? Number(q.gestionId) : undefined,
    }, q.formato ?? 'json');
    responderLibro(res, r);
  },
  balanceComprobacion: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: string; gestionId?: string; formato?: FormatoExportacion };
    const r = await service.obtenerBalanceComprobacion({
      sucursalId: q.sucursalId ? Number(q.sucursalId) : undefined,
      gestionId: q.gestionId ? Number(q.gestionId) : undefined,
    }, q.formato ?? 'json');
    responderLibro(res, r);
  },
});

const crearEstadosYFinanzasController = (service: ContabilidadService) => ({
  balanceGeneral: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: string; gestionId?: string; formato?: FormatoExportacion };
    const r = await service.obtenerBalanceGeneral({
      sucursalId: q.sucursalId ? Number(q.sucursalId) : undefined,
      gestionId: q.gestionId ? Number(q.gestionId) : undefined,
    }, q.formato ?? 'json');
    responderLibro(res, r);
  },
  estadoResultados: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: string; gestionId?: string; formato?: FormatoExportacion };
    const r = await service.obtenerEstadoResultados({
      sucursalId: q.sucursalId ? Number(q.sucursalId) : undefined,
      gestionId: q.gestionId ? Number(q.gestionId) : undefined,
    }, q.formato ?? 'json');
    responderLibro(res, r);
  },
  flujoCaja: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: string; gestionId?: string; formato?: FormatoExportacion };
    const r = await service.obtenerFlujoCaja({
      sucursalId: q.sucursalId ? Number(q.sucursalId) : undefined,
      gestionId: q.gestionId ? Number(q.gestionId) : undefined,
    }, q.formato ?? 'json');
    responderLibro(res, r);
  },
  presupuestos: async (req: Request, res: Response) => {
    res.json(await service.obtenerPresupuestos(Number(req.query.gestionId || 1)));
  },
  guardarPresupuesto: async (req: Request, res: Response) => {
    const ctx = contextoDe(req);
    res.status(201).json(await service.guardarPresupuesto(req.body, ctx.usuarioId ?? undefined));
  },
  ejecucionPresupuesto: async (req: Request, res: Response) => {
    res.json(await service.obtenerEjecucionPresupuestaria(Number(req.query.gestionId || 1)));
  },
  indicadores: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: unknown; gestionId?: unknown };
    res.json(await service.obtenerIndicadores(aNumeroOpcional(q.gestionId), aNumeroOpcional(q.sucursalId)));
  },
  eventosPendientes: async (req: Request, res: Response) => {
    const q = req.query as { estado?: string };
    res.json(await service.listarEventosPendientes(q.estado ? { estado: q.estado } : undefined));
  },
  reprocesarEventos: async (_req: Request, res: Response) => {
    res.json(await service.reprocesarEventosError());
  },
});

const crearAvanzadaController = (service: ContabilidadService) => ({
  simulacionTributaria: async (req: Request, res: Response) => {
    const q = req.query as Record<string, unknown>;
    res.json(await service.simularLiquidacionTributaria({
      sucursalId: aNumeroOpcional(q.sucursalId),
      gestionId: aNumeroOpcional(q.gestionId),
      periodo: typeof q.periodo === 'string' ? q.periodo : undefined,
      ventasBrutas: aNumeroOpcional(q.ventasBrutas),
      comprasBrutas: aNumeroOpcional(q.comprasBrutas),
      saldoCreditoAnterior: aNumeroOpcional(q.saldoCreditoAnterior),
      saldoIueDisponible: aNumeroOpcional(q.saldoIueDisponible),
    }));
  },
  puntoEquilibrio: async (req: Request, res: Response) => {
    const q = req.query as Record<string, unknown>;
    res.json(await service.obtenerPuntoEquilibrio({
      alquiler: aNumeroOpcional(q.alquiler),
      sueldos: aNumeroOpcional(q.sueldos),
      servicios: aNumeroOpcional(q.servicios),
      segurosSoftware: aNumeroOpcional(q.segurosSoftware),
    }));
  },
  dupontYCCC: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: unknown; gestionId?: unknown };
    res.json(await service.obtenerDuPontYCCC({
      sucursalId: aNumeroOpcional(q.sucursalId),
      gestionId: aNumeroOpcional(q.gestionId),
    }));
  },
  procesarBajaVencimiento: async (req: Request, res: Response) => {
    const ctx = contextoDe(req);
    res.status(201).json(await service.procesarBajaPorVencimiento(req.body, ctx.usuarioId ?? undefined));
  },
  procesarDepreciacionMensual: async (req: Request, res: Response) => {
    const ctx = contextoDe(req);
    res.status(201).json(await service.procesarDepreciacionMensual(req.body, ctx.usuarioId ?? undefined));
  },
});

export const crearContabilidadController = (service: ContabilidadService) => ({
  ...crearCuentasYGestionesController(service),
  ...crearComprobantesYLibrosController(service),
  ...crearEstadosYFinanzasController(service),
  ...crearAvanzadaController(service),
});
