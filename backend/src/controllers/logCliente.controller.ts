import type { Request, Response } from 'express';
import type { LogClienteService, ReporteCliente } from '../services/logCliente.service.js';

export const crearLogClienteController = (service: LogClienteService) => ({
  registrar: async (req: Request, res: Response) => {
    service.registrar(req.body as ReporteCliente, req.ip ?? null);
    res.status(204).end();
  },
});
