import type { Request, Response } from 'express';
import type { BitacoraService } from '../services/bitacora.service.js';
import type { FiltroBitacora } from '../repositories/bitacora.repository.js';

const aCadenaOpcional = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim() : undefined;

const aFechaOpcional = (v: unknown): Date | undefined =>
  v ? new Date(String(v)) : undefined;

const aEnteroPositivo = (v: unknown, defecto: number): number => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : defecto;
};

const aUsuarioId = (v: unknown): number | undefined => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
};

const armarFiltro = (q: Record<string, unknown>): FiltroBitacora => ({
  usuarioId: aUsuarioId(q.usuarioId),
  accion: aCadenaOpcional(q.accion),
  entidad: aCadenaOpcional(q.entidad),
  desde: aFechaOpcional(q.desde),
  hasta: aFechaOpcional(q.hasta),
  pagina: aEnteroPositivo(q.pagina, 1),
  tamano: aEnteroPositivo(q.tamano, 25),
});

export const crearBitacoraController = (service: BitacoraService) => ({
  listar: async (req: Request, res: Response) => {
    res.json(await service.listar(armarFiltro(req.query as Record<string, unknown>)));
  },
});
