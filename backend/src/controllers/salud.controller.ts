import type { Request, Response } from 'express';
import type { SaludService } from '../services/salud.service.js';

export const crearSaludController = (service: SaludService) => ({
  vivo: (_req: Request, res: Response) => {
    res.json(service.vivo());
  },
  listo: async (_req: Request, res: Response) => {
    const estado = await service.listo();
    res.status(estado.estado === 'ok' ? 200 : 503).json(estado);
  },
});
