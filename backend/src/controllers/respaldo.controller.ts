import type { Request, Response } from 'express';
import type { RespaldoService } from '../services/respaldo.service.js';
import { contextoDe } from '../shared/contextoHttp.js';

export const crearRespaldoController = (service: RespaldoService) => ({
  listar: async (_req: Request, res: Response) => {
    res.json(await service.listar());
  },

  generar: async (req: Request, res: Response) => {
    const ctx = contextoDe(req);
    const reg = await service.generarRespaldo({
      creadoPor: ctx.usuarioId ?? undefined,
      tipo: req.body.tipo,
    });
    res.status(201).json(reg);
  },

  restaurar: async (req: Request, res: Response) => {
    const ctx = contextoDe(req);
    const id = Number(req.params.id);
    const resultado = await service.restaurar(id, ctx.usuarioId);
    res.json(resultado);
  },

  depurar: async (_req: Request, res: Response) => {
    const eliminados = await service.depurarExpirados();
    res.json({ eliminados, mensaje: `Se purgaron ${eliminados} respaldos expirados (>30 días)` });
  },
});
