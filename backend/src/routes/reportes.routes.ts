import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { crearReportesController } from '../controllers/reportes.controller.js';
import { autorizar } from '../middlewares/autorizar.js';
import { validate } from '../middlewares/validate.js';
import type { ReportesService } from '../services/reportes.service.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const filtroReporteVentasSchema = z.object({
  desde: z.string().trim().optional(),
  hasta: z.string().trim().optional(),
  sucursalId: z.coerce.number().int().positive().optional(),
  formato: z.enum(['json', 'pdf', 'xlsx']).optional(),
});

const filtroReporteRotacionSchema = z.object({
  sucursalId: z.coerce.number().int().positive().optional(),
  formato: z.enum(['json', 'pdf', 'xlsx']).optional(),
});

const filtroReporteProveedoresSchema = z.object({
  desde: z.string().trim().optional(),
  hasta: z.string().trim().optional(),
  formato: z.enum(['json', 'pdf', 'xlsx']).optional(),
});

const filtroReporteInventarioSchema = z.object({
  sucursalId: z.coerce.number().int().positive().optional(),
  formato: z.enum(['json', 'pdf', 'xlsx']).optional(),
});

const filtroReporteFiscalSchema = z.object({
  mes: z.coerce.number().int().min(1).max(12).optional(),
  anio: z.coerce.number().int().min(2000).max(2100).optional(),
  sucursalId: z.coerce.number().int().positive().optional(),
  formato: z.enum(['json', 'pdf', 'xlsx']).optional(),
});

const filtroReporteIndicadoresSchema = z.object({
  sucursalId: z.coerce.number().int().positive().optional(),
});

export const crearReportesRouter = (service: ReportesService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearReportesController(service);

  router.use(autenticar());

  router.get('/ventas', autorizar('reportes:ver'), validate(filtroReporteVentasSchema, 'query'), asyncHandler(c.ventas));
  router.get('/rotacion', autorizar('reportes:ver'), validate(filtroReporteRotacionSchema, 'query'), asyncHandler(c.rotacion));
  router.get('/proveedores', autorizar('reportes:ver'), validate(filtroReporteProveedoresSchema, 'query'), asyncHandler(c.proveedores));
  router.get('/inventario-mensual', autorizar('reportes:ver'), validate(filtroReporteInventarioSchema, 'query'), asyncHandler(c.inventarioMensual));
  router.get('/fiscal', autorizar('reportes:ver'), validate(filtroReporteFiscalSchema, 'query'), asyncHandler(c.fiscal));
  router.get('/indicadores', autorizar('reportes:ver'), validate(filtroReporteIndicadoresSchema, 'query'), asyncHandler(c.indicadores));

  return router;
};
