import type { Request, Response } from 'express';
import type { DatosActualizacion, DatosNuevoUsuario, UsuarioService } from '../services/usuario.service.js';
import type { FiltroUsuario } from '../repositories/usuario.repository.js';
import { contextoDe } from '../shared/contextoHttp.js';

export const crearUsuarioController = (service: UsuarioService) => ({
  listar: async (req: Request, res: Response) => {
    res.json(await service.listar(req.query as FiltroUsuario));
  },
  obtener: async (req: Request, res: Response) => {
    res.json(await service.obtener(Number(req.params.id)));
  },
  crear: async (req: Request, res: Response) => {
    res.status(201).json(await service.crear(req.body as DatosNuevoUsuario, contextoDe(req)));
  },
  actualizar: async (req: Request, res: Response) => {
    res.json(await service.actualizar(Number(req.params.id), req.body as DatosActualizacion, contextoDe(req)));
  },
  restablecerClave: async (req: Request, res: Response) => {
    await service.restablecerClave(Number(req.params.id), (req.body as { password: string }).password, contextoDe(req));
    res.status(204).end();
  },
});
