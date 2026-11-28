import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { InventarioService } from '../services/inventario.service.js';
import { crearInventarioController } from '../controllers/inventario.controller.js';
import { validate } from '../middlewares/validate.js';
import { autorizar } from '../middlewares/autorizar.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const entero = z.coerce.number().int().positive();
const fecha = z.iso.date();
const consultaLotes = z.object({
  sucursalId: entero.optional(),
  medicamentoId: entero.optional(),
  soloConStock: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
});
const consultaSemaforo = z.object({ sucursalId: entero.optional(), semaforo: z.enum(['VENCIDO', 'ROJO', 'AMARILLO', 'VERDE']).optional() });
const consultaInventario = z.object({ sucursalId: entero.optional(), texto: z.string().trim().min(1).max(100).optional() });
const recepcion = z.object({
  medicamentoId: z.number().int().positive(),
  sucursalId: z.number().int().positive(),
  numeroLote: z.string().trim().min(1).max(40),
  fechaFabricacion: fecha,
  fechaVencimiento: fecha,
  cantidad: z.number().int().positive().max(1_000_000),
  costoUnitario: z.number().min(0).max(1_000_000),
});
const umbrales = z.object({
  medicamentoId: z.number().int().positive(),
  stockMinimo: z.number().int().min(0).max(1_000_000),
  puntoReorden: z.number().int().min(0).max(1_000_000),
});

/** Lotes, existencias, kardex y umbrales (RF-03 a RF-06). */
export const crearInventarioRouter = (service: InventarioService, autenticar: () => RequestHandler) => {
  const router = Router();
  const c = crearInventarioController(service);
  // Se monta en la raiz de /api: la autenticacion va ruta por ruta para que una URL inexistente siga dando 404 y no 401.
  const sesion = autenticar();
  router.get('/lotes', sesion, autorizar('inventario:ver'), validate(consultaLotes, 'query'), asyncHandler(c.listarLotes));
  router.post('/lotes', sesion, autorizar('inventario:registrar'), validate(recepcion), asyncHandler(c.recibirLote));
  router.get('/lotes/semaforo', sesion, autorizar('inventario:ver'), validate(consultaSemaforo, 'query'), asyncHandler(c.semaforo));
  router.get('/inventario', sesion, autorizar('inventario:ver'), validate(consultaInventario, 'query'), asyncHandler(c.inventario));
  router.get('/inventario/disponibilidad/:medicamentoId', sesion, autorizar('transferencias:solicitar'), validate(z.object({ medicamentoId: entero }), 'params'), asyncHandler(c.disponibilidad));
  router.get('/kardex/:loteId', sesion, autorizar('inventario:ver'), validate(z.object({ loteId: entero }), 'params'), asyncHandler(c.kardex));
  router.put('/stock-minimo', sesion, autorizar('catalogo:gestionar'), validate(umbrales), asyncHandler(c.fijarUmbrales));
  return router;
};
