import type { Request, Response } from 'express';
import type { DatosRecepcion, FiltroInventario, InventarioService } from '../services/inventario.service.js';
import type { Semaforo } from '../services/inventario.reglas.js';
import { contextoDe } from '../shared/contextoHttp.js';

export const crearInventarioController = (service: InventarioService) => ({
  listarLotes: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: number; medicamentoId?: number; soloConStock?: boolean };
    res.json(await service.listarLotes(q, contextoDe(req)));
  },
  recibirLote: async (req: Request, res: Response) => {
    res.status(201).json(await service.recibirLote(req.body as DatosRecepcion, contextoDe(req)));
  },
  semaforo: async (req: Request, res: Response) => {
    res.json(await service.tableroSemaforo(req.query as { sucursalId?: number; semaforo?: Semaforo }, contextoDe(req)));
  },
  inventario: async (req: Request, res: Response) => {
    res.json(await service.inventario(req.query as FiltroInventario, contextoDe(req)));
  },
  disponibilidad: async (req: Request, res: Response) => {
    res.json(await service.disponibilidad(Number(req.params.medicamentoId)));
  },
  kardex: async (req: Request, res: Response) => {
    res.json(await service.kardex(Number(req.params.loteId), contextoDe(req)));
  },
  fijarUmbrales: async (req: Request, res: Response) => {
    await service.fijarUmbrales(req.body as { medicamentoId: number; stockMinimo: number; puntoReorden: number }, contextoDe(req));
    res.status(204).end();
  },
});
