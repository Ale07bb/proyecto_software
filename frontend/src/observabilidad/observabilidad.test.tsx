import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiGet, textoError } from '@/api/client';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { IdiomaProvider } from '@/i18n/IdiomaProvider';
import { fijarUsuarioParaLogs, instalarManejadoresGlobales, reiniciarReportes, reportarError } from './reportar';

type Llamada = [string, RequestInit | undefined];

const reportesEnviados = (fetchMock: ReturnType<typeof vi.fn>) =>
  (fetchMock.mock.calls as Llamada[])
    .filter(([url]) => url.endsWith('/logs/cliente'))
    .map(([, init]) => JSON.parse(init?.body as string) as Record<string, unknown>);

describe('Observabilidad del frontend', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    reiniciarReportes();
    fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('cada llamada a la API envia X-Request-Id', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 200 }));
    await apiGet('/algo');
    const cabeceras = (fetchMock.mock.calls[0] as Llamada)[1]?.headers as Record<string, string>;
    expect(cabeceras['X-Request-Id']).toMatch(/^[\w-]{8,64}$/);
  });

  it('un fallo del servidor trae el codigo de soporte y se muestra al usuario', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ codigo: 'ERROR_INTERNO', mensaje: 'Error interno del servidor', idPeticion: 'abc-12345' }), { status: 500 }));
    const error = await apiGet('/algo').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).idPeticion).toBe('abc-12345');
    expect(textoError(error)).toBe('Error interno del servidor (código de soporte: abc-12345)');
  });

  it('un error 4xx no agrega codigo de soporte (no es un fallo del sistema)', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ codigo: 'SIN_PERMISO', mensaje: 'No tiene permiso', idPeticion: 'abc-12345' }), { status: 403 }));
    expect(textoError(await apiGet('/algo').catch((e: unknown) => e))).toBe('No tiene permiso');
  });

  it('sin red se convierte en ApiError SIN_CONEXION', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const error = (await apiGet('/algo').catch((e: unknown) => e)) as ApiError;
    expect(error).toMatchObject({ status: 0, codigo: 'SIN_CONEXION' });
  });

  it('reportarError envia mensaje, origen, ruta sin query y usuario; nunca lanza', async () => {
    fijarUsuarioParaLogs(7);
    window.history.pushState({}, '', '/usuarios?busqueda=ana@correo.com');
    const { idIncidente } = reportarError(new Error('fallo de prueba'), 'prueba');
    await Promise.resolve();
    const [reporte] = reportesEnviados(fetchMock);
    expect(reporte).toMatchObject({ nivel: 'error', mensaje: 'fallo de prueba', origen: 'prueba', url: '/usuarios', usuarioId: 7, idPeticion: idIncidente });
    expect(JSON.stringify(reporte)).not.toContain('ana@correo.com');
    fetchMock.mockRejectedValue(new Error('servidor caido'));
    expect(() => reportarError(new Error('otro fallo'), 'prueba')).not.toThrow();
    fijarUsuarioParaLogs(null);
  });

  it('descarta repetidos seguidos y limita a 10 reportes por sesion', () => {
    reportarError(new Error('igual'), 'p');
    reportarError(new Error('igual'), 'p');
    expect(reportesEnviados(fetchMock)).toHaveLength(1);
    for (let i = 0; i < 20; i++) reportarError(new Error(`distinto ${i}`), 'p');
    expect(reportesEnviados(fetchMock)).toHaveLength(10);
  });

  it('los manejadores globales reportan errores de script y promesas sin catch', () => {
    const quitar = instalarManejadoresGlobales();
    window.dispatchEvent(new ErrorEvent('error', { error: new Error('error global'), message: 'error global' }));
    const rechazo = new Event('unhandledrejection') as Event & { reason: unknown };
    rechazo.reason = new Error('promesa sin catch');
    window.dispatchEvent(rechazo);
    expect(reportesEnviados(fetchMock).map((r) => r.origen)).toEqual(['window.onerror', 'unhandledrejection']);
    const retirados = vi.spyOn(window, 'removeEventListener');
    quitar();
    expect(retirados.mock.calls.map(([tipo]) => tipo)).toEqual(['error', 'unhandledrejection']);
  });

  it('ErrorBoundary: muestra pantalla de error con codigo de soporte y lo reporta con ese mismo codigo', () => {
    const Rota = () => {
      throw new Error('render roto');
    };
    render(
      <IdiomaProvider>
        <ErrorBoundary>
          <Rota />
        </ErrorBoundary>
      </IdiomaProvider>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Ocurrió un error inesperado');
    const [reporte] = reportesEnviados(fetchMock);
    expect(reporte).toMatchObject({ origen: 'ErrorBoundary', mensaje: 'render roto' });
    expect(screen.getByRole('alert')).toHaveTextContent((reporte!.idPeticion as string).slice(0, 8));
    expect(String(reporte!.pila)).toContain('Componentes:');
  });
});
