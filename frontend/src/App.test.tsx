import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ADMIN, AUXILIAR, montar, simularApi } from './test-utils';

const escribirLogin = async (clave = 'Clave#Segura2026') => {
  await userEvent.type(await screen.findByLabelText('Correo electrónico'), 'u@test.com');
  await userEvent.type(screen.getByLabelText('Contraseña'), clave);
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
};

describe('App', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('sin sesion redirige al inicio de sesion', async () => {
    simularApi();
    montar('/');
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
  });

  it('login correcto: entra al panel y muestra sucursales y estado del servidor', async () => {
    simularApi({ 'POST /auth/login': () => ({ cuerpo: { estado: 'OK', token: 'tok', usuario: AUXILIAR } }) });
    montar('/');
    await escribirLogin();
    expect(await screen.findByText('Equipetrol')).toBeInTheDocument();
    expect(await screen.findByText('En línea')).toBeInTheDocument();
    expect(sessionStorage.getItem('sigfar.token')).toBe('tok');
  });

  it('credenciales incorrectas muestran un error y no abren sesion', async () => {
    simularApi({ 'POST /auth/login': () => ({ status: 401, cuerpo: { codigo: 'NO_AUTENTICADO', mensaje: 'Credenciales invalidas' } }) });
    montar('/');
    await escribirLogin('mala');
    expect(await screen.findByText('Correo o contraseña incorrectos')).toBeInTheDocument();
    expect(sessionStorage.getItem('sigfar.token')).toBeNull();
  });

  it('cuenta bloqueada muestra el aviso de bloqueo', async () => {
    simularApi({ 'POST /auth/login': () => ({ status: 423, cuerpo: { codigo: 'CUENTA_BLOQUEADA', mensaje: 'bloqueada' } }) });
    montar('/');
    await escribirLogin();
    expect(await screen.findByText(/Cuenta bloqueada por intentos fallidos/)).toBeInTheDocument();
  });

  it('con doble autenticacion pide el codigo y luego entra', async () => {
    simularApi({
      'POST /auth/login': () => ({ cuerpo: { estado: 'REQUIERE_2FA', tokenTemporal: 'temp' } }),
      'POST /auth/2fa/verificar': (c) =>
        (c as { codigo: string }).codigo === '123456'
          ? { cuerpo: { estado: 'OK', token: 'tok', usuario: ADMIN } }
          : { status: 401, cuerpo: { codigo: 'NO_AUTENTICADO', mensaje: 'x' } },
    });
    montar('/');
    await escribirLogin();
    const campo = await screen.findByLabelText('Código de verificación');
    await userEvent.type(campo, '000000');
    await userEvent.click(screen.getByRole('button', { name: 'Verificar' }));
    expect(await screen.findByText('Código incorrecto')).toBeInTheDocument();
    await userEvent.clear(campo);
    await userEvent.type(campo, '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Verificar' }));
    expect(await screen.findByText(/Bienvenido/)).toBeInTheDocument();
  });

  it('permite volver al formulario de credenciales desde el paso de 2FA', async () => {
    simularApi({
      'POST /auth/login': () => ({ cuerpo: { estado: 'REQUIERE_2FA', tokenTemporal: 'temp' } }),
    });
    montar('/');
    await escribirLogin();
    expect(await screen.findByLabelText('Código de verificación')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Volver al inicio de sesión/i }));
    expect(await screen.findByLabelText('Correo electrónico')).toBeInTheDocument();
  });

  it('un rol sensible debe enrolar 2FA: muestra el QR y entra al confirmar', async () => {
    simularApi({
      'POST /auth/login': () => ({ cuerpo: { estado: 'REQUIERE_ENROLAR_2FA', tokenTemporal: 'temp' } }),
      'POST /auth/2fa/activar': () => ({ cuerpo: { secreto: 'ABCDEF', otpauthUrl: 'otpauth://x', qr: 'data:image/png;base64,AAAA' } }),
      'POST /auth/2fa/confirmar': () => ({ cuerpo: { estado: 'OK', token: 'tok', usuario: ADMIN } }),
    });
    montar('/');
    await escribirLogin();
    expect(await screen.findByRole('heading', { name: 'Active la doble autenticación' })).toBeInTheDocument();
    expect(screen.getByAltText(/Código QR/)).toHaveAttribute('src', 'data:image/png;base64,AAAA');
    await userEvent.type(screen.getByLabelText('Código de verificación'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Activar y entrar' }));
    expect(await screen.findByText(/Bienvenido/)).toBeInTheDocument();
  });

  it('el menu muestra solo lo que el rol puede usar', async () => {
    simularApi({}, AUXILIAR);
    montar('/', true);
    expect(await screen.findByText(/Bienvenido/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Usuarios' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Bitácora' })).not.toBeInTheDocument();
  });

  it('un rol sin permiso que entra por URL ve acceso denegado', async () => {
    simularApi({}, AUXILIAR);
    montar('/usuarios', true);
    expect(await screen.findByText('Acceso denegado')).toBeInTheDocument();
  });

  it('el administrador ve el menu de usuarios y bitacora y puede listar usuarios', async () => {
    simularApi({
      'GET /usuarios': () => ({ cuerpo: [{ ...AUXILIAR, id: 7, nombre: 'Ana Gomez', email: 'ana@test.com' }] }),
      'GET /roles': () => ({ cuerpo: [{ id: 1, nombre: 'ADMINISTRADOR', descripcion: '', permisos: [] }] }),
    }, ADMIN);
    montar('/usuarios', true);
    expect(await screen.findByText('Ana Gomez')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bitácora' })).toBeInTheDocument();
  });

  it('el administrador crea un usuario desde el formulario', async () => {
    const crear = vi.fn((_c: unknown) => ({ status: 201, cuerpo: { ...AUXILIAR, id: 9 } }));
    simularApi({
      'GET /usuarios': () => ({ cuerpo: [] }),
      'GET /roles': () => ({ cuerpo: [{ id: 3, nombre: 'AUXILIAR_FARMACIA', descripcion: '', permisos: [] }] }),
      'POST /usuarios': crear,
    }, ADMIN);
    montar('/usuarios', true);
    await userEvent.click(await screen.findByRole('button', { name: 'Nuevo usuario' }));
    await userEvent.type(screen.getByLabelText('Nombre completo'), 'Maria Lopez');
    await userEvent.type(screen.getByLabelText('Correo'), 'maria@test.com');
    await userEvent.type(screen.getByLabelText('Contraseña inicial'), 'Maria#Clave2026');
    await userEvent.click(screen.getByRole('button', { name: 'Crear usuario' }));
    await waitFor(() => expect(crear).toHaveBeenCalledWith({ nombre: 'Maria Lopez', email: 'maria@test.com', password: 'Maria#Clave2026', rolId: 3, sucursalId: 1 }));
  });

  it('la bitacora muestra los registros', async () => {
    simularApi({
      'GET /bitacora': () => ({ cuerpo: { total: 1, pagina: 1, tamano: 20, registros: [{ id: '1', fechaHora: '2026-11-16T10:00:00Z', usuarioNombre: 'Kevin', ip: '10.0.0.5', accion: 'LOGIN_OK', entidad: 'USUARIO', entidadId: '1', detalle: null, resultado: 'OK' }] } }),
    }, ADMIN);
    montar('/bitacora', true);
    expect(await screen.findByText('LOGIN_OK')).toBeInTheDocument();
    expect(screen.getByText('10.0.0.5')).toBeInTheDocument();
  });

  it('cerrar sesion vuelve al login y borra el token', async () => {
    simularApi({}, AUXILIAR);
    montar('/', true);
    await userEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(sessionStorage.getItem('sigfar.token')).toBeNull();
  });

  it('cambia el idioma a ingles', async () => {
    simularApi({}, AUXILIAR);
    montar('/', true);
    await userEvent.selectOptions(await screen.findByLabelText('Idioma'), 'en');
    expect(await screen.findByText('Dashboard')).toBeInTheDocument();
  });

  it('muestra pagina 404 para rutas inexistentes con sesion', async () => {
    simularApi({}, AUXILIAR);
    montar('/no-existe', true);
    expect(await screen.findByText('Página no encontrada')).toBeInTheDocument();
  });
});
