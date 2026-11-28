import type { Request, Response } from 'express';
import type { ReportesService } from '../services/reportes.service.js';
import type { FormatoExportacion } from '../services/contabilidad.exportador.js';
import { guardarCopiaLocal } from '../utils/archivo-local.js';

const responderReporte = (res: Response, resultado: unknown): void => {
  if (resultado && typeof resultado === 'object' && 'tipoMime' in resultado && 'contenido' in resultado) {
    const exp = resultado as { tipoMime: string; nombreArchivo: string; contenido: string | Buffer };
    const rutaLocal = guardarCopiaLocal('reportes', exp.nombreArchivo, exp.contenido);
    res.setHeader('Content-Type', exp.tipoMime);
    res.setHeader('Content-Disposition', `attachment; filename="${exp.nombreArchivo}"`);
    res.setHeader('X-Archivo-Local', rutaLocal);
    res.send(exp.contenido);
    return;
  }
  res.json(resultado);
};

export const crearReportesController = (service: ReportesService) => ({
  ventas: async (req: Request, res: Response) => {
    const q = req.query as { desde?: string; hasta?: string; sucursalId?: string; formato?: string };
    const r = await service.reporteVentas({
      desde: q.desde,
      hasta: q.hasta,
      sucursalId: q.sucursalId ? Number(q.sucursalId) : undefined,
      formato: q.formato as FormatoExportacion | undefined,
    });
    responderReporte(res, r);
  },

  rotacion: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: string; formato?: string };
    const r = await service.reporteRotacion({
      sucursalId: q.sucursalId ? Number(q.sucursalId) : undefined,
      formato: q.formato as FormatoExportacion | undefined,
    });
    responderReporte(res, r);
  },

  proveedores: async (req: Request, res: Response) => {
    const q = req.query as { desde?: string; hasta?: string; formato?: string };
    const r = await service.reporteProveedores({
      desde: q.desde,
      hasta: q.hasta,
      formato: q.formato as FormatoExportacion | undefined,
    });
    responderReporte(res, r);
  },

  inventarioMensual: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: string; formato?: string };
    const r = await service.reporteInventarioMensual({
      sucursalId: q.sucursalId ? Number(q.sucursalId) : undefined,
      formato: q.formato as FormatoExportacion | undefined,
    });
    responderReporte(res, r);
  },

  fiscal: async (req: Request, res: Response) => {
    const q = req.query as { mes?: string; anio?: string; sucursalId?: string; formato?: string };
    const ahora = new Date();
    const mes = q.mes ? Number(q.mes) : ahora.getMonth() + 1;
    const anio = q.anio ? Number(q.anio) : ahora.getFullYear();

    const r = await service.reporteFiscal({
      mes,
      anio,
      sucursalId: q.sucursalId ? Number(q.sucursalId) : undefined,
      formato: q.formato as FormatoExportacion | undefined,
    });
    responderReporte(res, r);
  },

  indicadores: async (req: Request, res: Response) => {
    const q = req.query as { sucursalId?: string };
    const r = await service.obtenerIndicadores(q.sucursalId ? Number(q.sucursalId) : undefined);
    res.json(r);
  },
});
