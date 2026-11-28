import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { MedicamentoService } from '../services/medicamento.service.js';
import { crearMedicamentoController } from '../controllers/medicamento.controller.js';
import { validate } from '../middlewares/validate.js';
import { autorizar } from '../middlewares/autorizar.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const id = z.object({ id: z.coerce.number().int().positive() });
const barras = z.object({ barras: z.string().trim().min(3).max(20) });
const consulta = z.object({
  texto: z.string().trim().min(1).max(100).optional(),
  estado: z.enum(['ACTIVO', 'INACTIVO']).optional(),
});

const texto = (max: number) => z.string().trim().min(1).max(max);
const campos = {
  nombreComercial: texto(120),
  principioActivo: texto(120),
  concentracion: texto(40),
  formaFarmaceutica: texto(40),
  precioVentaBase: z.number().positive().max(1_000_000),
  stockMinimo: z.number().int().min(0).max(1_000_000),
  puntoReorden: z.number().int().min(0).max(1_000_000),
  registroSanitario: z.string().trim().min(1).max(30).nullable().optional(),
};
const nuevo = z.object({ codigoBarras: z.string().trim().regex(/^[0-9A-Za-z-]{3,20}$/, 'Codigo de barras invalido'), ...campos })
  .refine((m) => m.puntoReorden >= m.stockMinimo, { path: ['puntoReorden'], message: 'No puede ser menor que el stock minimo' });
const cambios = z.object(campos).partial().refine((o) => Object.keys(o).length > 0, 'Indique al menos un campo a cambiar');

/** Catalogo de medicamentos (RF-01, RF-02): lectura para quien ve el catalogo, escritura solo con `catalogo:gestionar`. */
export const crearMedicamentoRouter = (service: MedicamentoService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearMedicamentoController(service);
  router.use(autenticar());
  router.get('/', autorizar('catalogo:ver'), validate(consulta, 'query'), asyncHandler(c.listar));
  // Antes de '/:id' para que "codigo" no se interprete como un id.
  router.get('/codigo/:barras', autorizar('catalogo:ver'), validate(barras, 'params'), asyncHandler(c.obtenerPorCodigo));
  router.get('/:id', autorizar('catalogo:ver'), validate(id, 'params'), asyncHandler(c.obtener));
  router.post('/', autorizar('catalogo:gestionar'), validate(nuevo), asyncHandler(c.crear));
  router.put('/:id', autorizar('catalogo:gestionar'), validate(id, 'params'), validate(cambios), asyncHandler(c.actualizar));
  router.delete('/:id', autorizar('catalogo:gestionar'), validate(id, 'params'), asyncHandler(c.darDeBaja));
  return router;
};
