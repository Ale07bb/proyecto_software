import type { Request, Response } from 'express';
import type { NotificacionService } from '../services/notificacion.service.js';
import { contextoDe } from '../shared/contextoHttp.js';

export const crearNotificacionController = (service: NotificacionService) => ({
  listar: async (req: Request, res: Response) => {
    const q = req.query as { canal?: string; estado?: string; limite?: string };
    const items = await service.listar({
      canal: q.canal,
      estado: q.estado,
      limite: q.limite ? Number(q.limite) : 50,
    });
    res.json(items);
  },

  enviar: async (req: Request, res: Response) => {
    const ctx = contextoDe(req);
    const reg = await service.enviar({
      ...req.body,
      usuarioId: ctx.usuarioId ?? undefined,
      sucursalId: req.body.sucursalId ?? ctx.sucursalId ?? undefined,
    });
    res.status(201).json(reg);
  },

  obtenerResumen: async (_req: Request, res: Response) => {
    res.json(await service.obtenerResumen());
  },
});
