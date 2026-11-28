import type { Request, Response } from 'express';
import type { CambiosProveedor, FiltroProveedor, NuevoProveedor } from '../repositories/proveedor.repository.js';
import type { FiltroOrdenes, LineaRecepcion, OrdenCompraService, SolicitudOrden } from '../services/ordenCompra.service.js';
import type { PrecioService } from '../services/precio.service.js';
import type { ProveedorService } from '../services/proveedor.service.js';
import type { ReposicionService } from '../services/reposicion.service.js';
import { contextoDe } from '../shared/contextoHttp.js';

export const crearProveedorController = (service: ProveedorService) => ({
  listar: async (req: Request, res: Response) => {
    res.json(await service.listar(req.query as FiltroProveedor));
  },
  obtener: async (req: Request, res: Response) => {
    res.json(await service.obtener(Number(req.params.id)));
  },
  crear: async (req: Request, res: Response) => {
    res.status(201).json(await service.crear(req.body as NuevoProveedor, contextoDe(req)));
  },
  actualizar: async (req: Request, res: Response) => {
    res.json(await service.actualizar(Number(req.params.id), req.body as CambiosProveedor, contextoDe(req)));
  },
});

export const crearOrdenCompraController = (service: OrdenCompraService) => ({
  listar: async (req: Request, res: Response) => {
    res.json(await service.listar(req.query as FiltroOrdenes, contextoDe(req)));
  },
  obtener: async (req: Request, res: Response) => {
    res.json(await service.obtener(Number(req.params.id), contextoDe(req)));
  },
  crear: async (req: Request, res: Response) => {
    res.status(201).json(await service.crear(req.body as SolicitudOrden, contextoDe(req)));
  },
  recibir: async (req: Request, res: Response) => {
    const { lineas } = req.body as { lineas: LineaRecepcion[] };
    res.json(await service.recibir(Number(req.params.id), lineas, contextoDe(req)));
  },
  cancelar: async (req: Request, res: Response) => {
    res.json(await service.cancelar(Number(req.params.id), contextoDe(req)));
  },
});

export const crearAbastecimientoController = (reposicion: ReposicionService, precios: PrecioService) => ({
  sugerida: async (req: Request, res: Response) => {
    res.json(await reposicion.sugerida(req.query as { sucursalId?: number }, contextoDe(req)));
  },
  precios: async (req: Request, res: Response) => {
    res.json(await precios.listar(req.query as { texto?: string }));
  },
  fijarPrecio: async (req: Request, res: Response) => {
    const { precioVentaBase } = req.body as { precioVentaBase: number };
    res.json(await precios.fijarPrecio(Number(req.params.id), precioVentaBase, contextoDe(req)));
  },
});
