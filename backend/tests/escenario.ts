import request from 'supertest';
import { CLAVE, montar } from './fakes.js';
import { codigoTotp, generarSecreto } from '../src/shared/totp.js';

/** 16/11/2026 11:00 en La Paz: la fecha fija de las pruebas de API. */
export const AHORA = new Date('2026-11-16T15:00:00Z');
export type Rol = Parameters<ReturnType<typeof montar>['agregarUsuario']>[0];
export const CALACOTO = { sucursalId: 2, sucursalNombre: 'Calacoto' };

/** Arma el mundo de prueba y devuelve un cliente autenticado por rol (con 2FA donde corresponde). */
export function escenario() {
  const h = montar(() => AHORA);
  const sesiones = new Map<string, { Authorization: string }>();
  const entrar = async (clave: string, rol: Rol, extra = {}) => {
    const email = `${clave}@test.com`;
    const secreto = generarSecreto();
    h.agregarUsuario(rol, email, { ...(['ADMINISTRADOR', 'CONTADOR'].includes(rol) ? { totpActivo: true, totpSecreto: secreto } : {}), ...extra });
    const paso1 = await request(h.app).post('/api/auth/login').send({ email, password: CLAVE });
    let token = paso1.body.token as string;
    if (paso1.body.estado === 'REQUIERE_2FA') {
      token = (await request(h.app).post('/api/auth/2fa/verificar').set('Authorization', `Bearer ${paso1.body.tokenTemporal}`).send({ codigo: codigoTotp(secreto, AHORA.getTime()) })).body.token;
    }
    sesiones.set(clave, { Authorization: `Bearer ${token}` });
  };
  const como = (clave: string) => sesiones.get(clave)!;
  const med = (parcial = {}) => h.mundo.sembrarMedicamento(parcial);
  return { ...h, entrar, como, med };
}
