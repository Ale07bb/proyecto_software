import type { Request, Response } from 'express';
import type { SolicitudTransferencia, TransferenciaService } from '../services/transferencia.service.js';
import { contextoDe } from '../shared/contextoHttp.js';
import { guardarCopiaLocal } from '../utils/archivo-local.js';
import { generarPdfGuiaRemision } from '../utils/generador-pdf.js';

const idDe = (req: Request) => Number(req.params.id);

export const crearTransferenciaController = (service: TransferenciaService) => ({
  solicitar: async (req: Request, res: Response) => {
    res.status(201).json(await service.solicitar(req.body as SolicitudTransferencia, contextoDe(req)));
  },
  listar: async (req: Request, res: Response) => {
    res.json(await service.listar(req.query as { estado?: string; sucursalId?: number }, contextoDe(req)));
  },
  obtener: async (req: Request, res: Response) => {
    res.json(await service.obtener(idDe(req), contextoDe(req)));
  },
  aprobar: async (req: Request, res: Response) => {
    res.json(await service.aprobar(idDe(req), contextoDe(req)));
  },
  despachar: async (req: Request, res: Response) => {
    res.json(await service.despachar(idDe(req), contextoDe(req)));
  },
  recibir: async (req: Request, res: Response) => {
    res.json(await service.recibir(idDe(req), contextoDe(req)));
  },
  guia: async (req: Request, res: Response) => {
    const g = await service.guia(idDe(req), contextoDe(req));
    if (req.query.formato === 'pdf') {
      const pdfBuf = generarPdfGuiaRemision(g);
      const nombre = `guia_remision_${g.numero}.pdf`;
      const rutaLocal = guardarCopiaLocal('transferencias', nombre, pdfBuf);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
      res.setHeader('X-Archivo-Local', rutaLocal);
      res.send(pdfBuf);
      return;
    }
    res.json(g);
  },
});
