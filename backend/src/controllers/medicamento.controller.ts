import type { Request, Response } from 'express';
import type { CambiosMedicamento, FiltroMedicamento, NuevoMedicamento } from '../repositories/medicamento.repository.js';
import type { MedicamentoService } from '../services/medicamento.service.js';
import { contextoDe } from '../shared/contextoHttp.js';

export const crearMedicamentoController = (service: MedicamentoService) => ({
  listar: async (req: Request, res: Response) => {
    res.json(await service.listar(req.query as FiltroMedicamento));
  },
  obtener: async (req: Request, res: Response) => {
    res.json(await service.obtener(Number(req.params.id)));
  },
  obtenerPorCodigo: async (req: Request, res: Response) => {
    res.json(await service.obtenerPorCodigo(String(req.params.barras)));
  },
  crear: async (req: Request, res: Response) => {
    res.status(201).json(await service.crear(req.body as NuevoMedicamento, contextoDe(req)));
  },
  actualizar: async (req: Request, res: Response) => {
    res.json(await service.actualizar(Number(req.params.id), req.body as CambiosMedicamento, contextoDe(req)));
  },
  darDeBaja: async (req: Request, res: Response) => {
    await service.darDeBaja(Number(req.params.id), contextoDe(req));
    res.status(204).end();
  },
});
