import type { Request } from 'express';
import type { Contexto } from './contexto.js';

export const contextoDe = (req: Request): Contexto => ({
  usuarioId: req.sesion?.usuario.id ?? null,
  ip: req.ip ?? null,
  sucursalId: req.sesion?.usuario.sucursalId ?? null,
  rol: req.sesion?.usuario.rol ?? null,
});
