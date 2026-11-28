import type { Request, Response } from 'express';
import type { SucursalService } from '../services/sucursal.service.js';

/** Capa HTTP: traduce peticion -> llamada al service -> respuesta. Sin reglas de negocio ni consultas. */
export const crearSucursalController = (service: SucursalService) => ({
  listar: async (req: Request, res: Response) => {
    const { ciudad, estado } = req.query as { ciudad?: string; estado?: string };
    res.json(await service.listar({ ciudad, estado }));
  },
  obtener: async (req: Request, res: Response) => {
    res.json(await service.obtener(Number(req.params.id)));
  },
});
