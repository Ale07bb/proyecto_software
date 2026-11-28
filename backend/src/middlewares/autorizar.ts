import type { RequestHandler } from 'express';
import type { Permiso } from '../shared/permisos.js';
import { ForbiddenError, UnauthorizedError } from '../shared/errors.js';

/** Exige que el usuario autenticado tenga TODOS los permisos indicados (control de acceso por rol, RBAC). */
export const autorizar =
  (...requeridos: Permiso[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.sesion) return next(UnauthorizedError());
    const tiene = req.sesion.usuario.permisos;
    if (!requeridos.every((p) => tiene.includes(p))) return next(ForbiddenError());
    next();
  };
