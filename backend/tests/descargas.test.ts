import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { sanitizarNombreArchivo, guardarCopiaLocal, obtenerCarpetaDescargas } from '../src/utils/archivo-local.js';
import { construirPdfDesdeLineas, generarPdfFactura, generarGuiaRemisionPdf } from '../src/utils/generador-pdf.js';
import { CLAVE, montar } from './fakes.js';
import fs from 'node:fs';
import path from 'node:path';

describe('Utilidades de Archivo Local y Descargas', () => {
  it('sanitiza nombres de archivo eliminando acentos y caracteres prohibidos', () => {
    const original = 'Reporte de Comprobación & Saldos: 2026/11.pdf';
    const sanitizado = sanitizarNombreArchivo(original);
    expect(sanitizado).toBe('Reporte_de_Comprobacion_Saldos_2026_11.pdf');
    expect(sanitizado).not.toContain('&');
    expect(sanitizado).not.toContain(':');
    expect(sanitizado).not.toContain('/');
    expect(sanitizado).not.toContain('ó');
  });

  it('resuelve la carpeta de descargas de manera portable y existe en disco', () => {
    const carpeta = obtenerCarpetaDescargas();
    expect(fs.existsSync(carpeta)).toBe(true);
  });

  it('guarda copias locales en el subdirectorio del módulo indicado', () => {
    const buffer = Buffer.from('contenido-de-prueba-local', 'utf-8');
    const rutaRelativa = guardarCopiaLocal('contabilidad', 'prueba_test.txt', buffer);
    expect(rutaRelativa).toBe('sigfar/descargas/contabilidad/prueba_test.txt');
    const carpeta = obtenerCarpetaDescargas();
    const rutaAbsoluta = path.join(carpeta, 'contabilidad', 'prueba_test.txt');
    expect(fs.existsSync(rutaAbsoluta)).toBe(true);
    expect(fs.readFileSync(rutaAbsoluta, 'utf-8')).toBe('contenido-de-prueba-local');
  });
});

describe('Generador de PDF Estándar Binario', () => {
  it('genera un buffer PDF con cabecera %PDF-1.4 y cierre %%EOF', () => {
    const lineas = ['REPORTE DE AUDITORIA', 'Total: Bs 100.00'];
    const buffer = construirPdfDesdeLineas('Reporte Test', lineas);
    const contenido = buffer.toString('utf-8');
    expect(contenido.startsWith('%PDF-1.4')).toBe(true);
    expect(contenido.trim().endsWith('%%EOF')).toBe(true);
    expect(contenido).toContain('/Font << /F1');
    expect(contenido).toContain('/BaseFont /Courier');
    expect(contenido).toContain('xref');
    expect(contenido).toContain('trailer');
  });

  it('genera factura PDF con número de factura, cliente y partidas', () => {
    const buffer = generarPdfFactura({
      nroFactura: 'F-2026-TEST',
      fechaHora: '2026-11-20',
      usuarioNombre: 'Cajero Prueba',
      totalBruto: 18.5,
      iva: 2.41,
      estado: 'EMITIDA',
      emisor: { razonSocial: 'FARMACORP S.A.', sucursal: 'Equipetrol' },
      lineas: [
        { medicamentoNombre: 'Paracetamol 500mg', numeroLote: 'LOT-P1', cantidad: 2, precioUnitario: 5, subtotal: 10 },
        { medicamentoNombre: 'Ibuprofeno 400mg', numeroLote: 'LOT-I1', cantidad: 1, precioUnitario: 8.5, subtotal: 8.5 },
      ],
    });
    const contenido = buffer.toString('utf-8');
    expect(contenido.startsWith('%PDF-1.4')).toBe(true);
    expect(contenido).toContain('F-2026-TEST');
    expect(contenido).toContain('FARMACORP S.A.');
    expect(contenido).toContain('Paracetamol 500mg');
  });

  it('genera guía de remisión PDF con número de guía y lotes FEFO', () => {
    const buffer = generarGuiaRemisionPdf({
      numero: 'GR-2026-TEST',
      fechaDespacho: '2026-11-20',
      origen: { nombre: 'Centro' },
      destino: { nombre: 'Equipetrol' },
      firma: 'HMAC-SHA256-TEST-FIRMA',
      firmaValida: true,
      lotes: [
        { medicamentoId: 1, numeroLote: 'LOT-2026-A', cantidad: 50, fechaVencimiento: '2027-06-30' },
      ],
    });
    const contenido = buffer.toString('utf-8');
    expect(contenido.startsWith('%PDF-1.4')).toBe(true);
    expect(contenido).toContain('GR-2026-TEST');
    expect(contenido).toContain('LOT-2026-A');
  });
});

describe('API de Descargas y Archivado Local (POST /api/descargas/archivar)', () => {
  const { app, agregarUsuario } = montar();
  agregarUsuario('AUXILIAR_FARMACIA', 'auxiliar@test.com');

  it('rechaza con 401 si no se envía cabecera de autenticación', async () => {
    const res = await request(app)
      .post('/api/descargas/archivar')
      .send({ modulo: 'contabilidad', archivo: 'test.pdf', contenidoBase64: 'dGVzdA==' });
    expect(res.status).toBe(401);
  });

  it('rechaza con 400 si faltan campos requeridos en el cuerpo', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: 'auxiliar@test.com', password: CLAVE });
    const token = login.body.token as string;

    const sinModulo = await request(app)
      .post('/api/descargas/archivar')
      .set('Authorization', `Bearer ${token}`)
      .send({ nombreArchivo: 'test.pdf', contenidoBase64: 'dGVzdA==' });
    expect(sinModulo.status).toBe(400);

    const sinBase64 = await request(app)
      .post('/api/descargas/archivar')
      .set('Authorization', `Bearer ${token}`)
      .send({ modulo: 'contabilidad', nombreArchivo: 'test.pdf' });
    expect(sinBase64.status).toBe(400);
  });

  it('archiva exitosamente el archivo en base64 y responde con 200 y ruta local', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: 'auxiliar@test.com', password: CLAVE });
    const token = login.body.token as string;

    const base64Data = Buffer.from('%PDF-1.4 test document', 'utf-8').toString('base64');
    const res = await request(app)
      .post('/api/descargas/archivar')
      .set('Authorization', `Bearer ${token}`)
      .send({
        modulo: 'contabilidad',
        nombreArchivo: 'balance_general_2026.pdf',
        contenidoBase64: base64Data,
      });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.rutaLocal).toBe('sigfar/descargas/contabilidad/balance_general_2026.pdf');
    expect(res.body.bytes).toBeGreaterThan(10);

    const carpeta = obtenerCarpetaDescargas();
    const rutaEnDisco = path.join(carpeta, 'contabilidad', 'balance_general_2026.pdf');
    expect(fs.existsSync(rutaEnDisco)).toBe(true);
  });
});
