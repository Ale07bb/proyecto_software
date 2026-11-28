import type { Request, Response } from 'express';
import type { SolicitudVenta, VentaService } from '../services/venta.service.js';
import { contextoDe } from '../shared/contextoHttp.js';
import { guardarCopiaLocal } from '../utils/archivo-local.js';
import { generarPdfFactura } from '../utils/generador-pdf.js';

export const crearVentaController = (service: VentaService) => ({
  crear: async (req: Request, res: Response) => {
    res.status(201).json(await service.crear(req.body as SolicitudVenta, contextoDe(req)));
  },
  listar: async (req: Request, res: Response) => {
    res.json(await service.listar(req.query as { sucursalId?: number; estado?: string; limite?: number }, contextoDe(req)));
  },
  obtener: async (req: Request, res: Response) => {
    res.json(await service.obtener(Number(req.params.id), contextoDe(req)));
  },
  comprobante: async (req: Request, res: Response) => {
    const c = await service.comprobante(Number(req.params.id), contextoDe(req));
    if (req.query.formato === 'pdf') {
      const pdfBuf = generarPdfFactura(c);
      const nombre = `factura_${c.nroFactura}.pdf`;
      const rutaLocal = guardarCopiaLocal('ventas', nombre, pdfBuf);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
      res.setHeader('X-Archivo-Local', rutaLocal);
      res.send(pdfBuf);
      return;
    }
    res.json(c);
  },
  anular: async (req: Request, res: Response) => {
    const { motivo } = req.body as { motivo: string };
    res.json(await service.anular(Number(req.params.id), motivo, contextoDe(req)));
  },
});
