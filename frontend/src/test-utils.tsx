import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { App } from './App';
import { AuthProvider } from './auth/AuthProvider';
import { IdiomaProvider } from './i18n/IdiomaProvider';
import type { Usuario } from './api/auth';

/** Utilidades compartidas por las pruebas de pantallas: usuario simulado, API simulada y montaje con proveedores. */
export const usuario = (rol: string, permisos: string[]): Usuario => ({
  id: 1, nombre: `Usuario ${rol}`, email: 'u@test.com', estado: 'ACTIVO', sucursalId: 1,
  sucursalNombre: 'Equipetrol', rolId: 1, rol, permisos, totpActivo: false,
});
export const AUXILIAR = usuario('AUXILIAR_FARMACIA', ['catalogo:ver', 'ventas:vender']);
export const ADMIN = usuario('ADMINISTRADOR', ['usuarios:gestionar', 'bitacora:ver', 'catalogo:ver']);
export const SUCURSALES = [{ id: 1, nombre: 'Equipetrol', ciudad: 'Santa Cruz', direccion: '', telefono: '', estado: 'ACTIVA' }];

export type Rutas = Record<string, (cuerpo: unknown) => { status?: number; cuerpo?: unknown }>;

/** Simula la API: cada clave es "METODO /ruta". */
export function simularApi(extra: Rutas = {}, sesion?: Usuario) {
  const rutas: Rutas = {
    'GET /health': () => ({ cuerpo: { estado: 'ok', servicio: 'sigfar-api', hora: '' } }),
    'GET /sucursales': () => ({ cuerpo: SUCURSALES }),
    ...(sesion ? { 'GET /auth/me': () => ({ cuerpo: sesion }), 'POST /auth/logout': () => ({ status: 204 }) } : {}),
    ...extra,
  };
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const ruta = url.replace(/^\/api/, '').split('?')[0] ?? '';
    const manejador = rutas[`${init?.method ?? 'GET'} ${ruta}`];
    if (!manejador) return new Response(JSON.stringify({ codigo: 'NO', mensaje: `sin simular ${ruta}` }), { status: 404 });
    const r = manejador(init?.body ? JSON.parse(init.body as string) : undefined);
    return new Response(r.status === 204 ? null : JSON.stringify(r.cuerpo ?? {}), { status: r.status ?? 200 });
  }));
}

export function montar(ruta = '/', conSesion = false) {
  if (conSesion) sessionStorage.setItem('sigfar.token', 'token-de-prueba');
  return render(
    <IdiomaProvider>
      <AuthProvider>
        <MemoryRouter initialEntries={[ruta]}>
          <App />
        </MemoryRouter>
      </AuthProvider>
    </IdiomaProvider>,
  );
}

