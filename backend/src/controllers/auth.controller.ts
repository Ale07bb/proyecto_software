import type { Request, Response } from 'express';
import type { AuthService } from '../services/auth.service.js';
import type { BitacoraService } from '../services/bitacora.service.js';
import { AppError } from '../shared/errors.js';
import { contextoDe } from '../shared/contextoHttp.js';

const obtenerSesionActiva = (req: Request) => {
  if (!req.sesion) {
    throw new AppError(401, 'NO_AUTENTICADO', 'Sesión no iniciada o inválida');
  }
  return req.sesion;
};

export const crearAuthController = (auth: AuthService, bitacora: BitacoraService) => ({
  login: async (req: Request, res: Response) => {
    const { email, password } = req.body as { email: string; password: string };
    res.json(await auth.login(email, password, req.ip ?? null));
  },
  verificar2fa: async (req: Request, res: Response) => {
    const sesion = obtenerSesionActiva(req);
    const { codigo } = req.body as { codigo: string };
    res.json(await auth.verificar2fa(sesion.usuario.id, codigo, req.ip ?? null));
  },
  activar2fa: async (req: Request, res: Response) => {
    const sesion = obtenerSesionActiva(req);
    res.json(await auth.iniciarActivacion2fa(sesion.usuario.id));
  },
  confirmar2fa: async (req: Request, res: Response) => {
    const sesion = obtenerSesionActiva(req);
    const { codigo } = req.body as { codigo: string };
    res.json(await auth.confirmar2fa(sesion.usuario.id, codigo, sesion.tipo === 'enrolar', req.ip ?? null));
  },
  yo: (req: Request, res: Response) => {
    const sesion = obtenerSesionActiva(req);
    res.json(sesion.usuario);
  },
  logout: async (req: Request, res: Response) => {
    const sesion = obtenerSesionActiva(req);
    await bitacora.registrar({ ...contextoDe(req), accion: 'LOGOUT', entidad: 'USUARIO', entidadId: sesion.usuario.id });
    res.status(204).end();
  },
});
