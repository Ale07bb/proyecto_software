import type { Request, Response } from 'express';
import type { FiltroAlerta } from '../repositories/alerta.repository.js';
import type { AlertaService } from '../services/alerta.service.js';
import { contextoDe } from '../shared/contextoHttp.js';

export const crearAlertaController = (service: AlertaService) => ({
  listar: async (req: Request, res: Response) => {
    res.json(await service.listar(req.query as FiltroAlerta, contextoDe(req)));
  },
  generar: async (req: Request, res: Response) => {
    res.json(await service.generar(contextoDe(req)));
  },
  atender: async (req: Request, res: Response) => {
    res.json(await service.atender(Number(req.params.id), contextoDe(req)));
  },
});
