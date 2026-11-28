import type { Request, Response } from 'express';
import type { BiometriaService } from '../services/biometria.service.js';
import { contextoDe } from '../shared/contextoHttp.js';

export const crearBiometriaController = (service: BiometriaService) => ({
  desafio: async (req: Request, res: Response) => {
    const ctx = contextoDe(req);
    const usuarioId = req.body.usuarioId ? Number(req.body.usuarioId) : ctx.usuarioId ?? 1;
    res.json(service.generarDesafio(usuarioId));
  },

  registrar: async (req: Request, res: Response) => {
    const ctx = contextoDe(req);
    const usuarioId = req.body.usuarioId ? Number(req.body.usuarioId) : ctx.usuarioId ?? 1;
    const cred = await service.registrarCredencial({
      usuarioId,
      credentialId: req.body.credentialId,
      publicKey: req.body.publicKey,
      dispositivo: req.body.dispositivo,
    });
    res.status(201).json(cred);
  },

  verificar: async (req: Request, res: Response) => {
    const ctx = contextoDe(req);
    const usuarioId = req.body.usuarioId ? Number(req.body.usuarioId) : ctx.usuarioId ?? 1;
    const sucursalId = req.body.sucursalId ? Number(req.body.sucursalId) : ctx.sucursalId ?? 1;
    const rolNombre = req.body.rolNombre ?? ctx.rol ?? 'AUXILIAR_FARMACIA';

    const resultado = await service.verificarAccesoBodega({
      usuarioId,
      sucursalId,
      rolNombre,
      credentialId: req.body.credentialId,
      desafio: req.body.desafio,
      lectorSimulado: req.body.lectorSimulado ?? true,
      ip: ctx.ip,
    });

    const status = resultado.autorizado ? 200 : 403;
    res.status(status).json(resultado);
  },

  accesos: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: string; resultado?: string; limite?: string };
    const lista = await service.listarAccesos({
      sucursalId: q.sucursalId ? Number(q.sucursalId) : undefined,
      resultado: q.resultado,
      limite: q.limite ? Number(q.limite) : 50,
    });
    res.json(lista);
  },
});
