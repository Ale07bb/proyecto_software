import type { Request, Response } from 'express';
import type { RolService } from '../services/rol.service.js';
import type { Permiso } from '../shared/permisos.js';
import { contextoDe } from '../shared/contextoHttp.js';

export const crearRolController = (service: RolService) => ({
  listar: async (_req: Request, res: Response) => {
    res.json(await service.listar());
  },
  actualizarPermisos: async (req: Request, res: Response) => {
    res.json(await service.actualizarPermisos(Number(req.params.id), (req.body as { permisos: Permiso[] }).permisos, contextoDe(req)));
  },
});
