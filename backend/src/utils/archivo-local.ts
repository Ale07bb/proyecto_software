import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

export const MODULOS_DESCARGA = [
  'reportes',
  'contabilidad',
  'transferencias',
  'ventas',
  'compras',
  'auditoria',
] as const;

export type ModuloDescarga = (typeof MODULOS_DESCARGA)[number];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Resuelve la ruta absoluta de la carpeta raíz de descargas locales de forma portable
 * tanto si el proceso corre desde la raíz del repo, desde sigfar/backend, o empaquetado en dist/.
 */
export function obtenerCarpetaDescargas(): string {
  const cwd = process.cwd();
  if (cwd.endsWith('backend')) {
    return path.resolve(cwd, '../descargas');
  }
  if (cwd.endsWith('sigfar')) {
    return path.resolve(cwd, 'descargas');
  }
  const desdeUtils = path.resolve(__dirname, '../../../descargas');
  if (fs.existsSync(desdeUtils)) {
    return desdeUtils;
  }
  return path.resolve(cwd, 'sigfar/descargas');
}

/** Sanitiza el nombre de archivo eliminando secuencias de escape y caracteres inválidos. */
export function sanitizarNombreArchivo(nombre: string): string {
  const sinAcentos = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\p{Diacritic}/gu, '');
  const sinSlashes = sinAcentos.replace(/[\\/:]/g, '_');
  const base = path.basename(sinSlashes).trim();
  const limpio = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_');
  return limpio.length > 0 ? limpio : `documento_${Date.now()}`;
}

/**
 * Guarda una copia local del archivo exportado en `sigfar/descargas/<modulo>/<nombre>`
 * y devuelve la ruta relativa normalizada para trazabilidad y auditoría.
 */
export function guardarCopiaLocal(
  modulo: ModuloDescarga,
  nombreArchivo: string,
  contenido: Buffer | string,
): string {
  const carpetaBase = obtenerCarpetaDescargas();
  const carpetaModulo = path.join(carpetaBase, modulo);
  if (!fs.existsSync(carpetaModulo)) {
    fs.mkdirSync(carpetaModulo, { recursive: true });
  }

  const nombreSeguro = sanitizarNombreArchivo(nombreArchivo);
  const rutaAbsoluta = path.join(carpetaModulo, nombreSeguro);
  const buffer = Buffer.isBuffer(contenido) ? contenido : Buffer.from(contenido, 'utf-8');

  fs.writeFileSync(rutaAbsoluta, buffer);

  // Retornar ruta normalizada con barras estándar
  return `sigfar/descargas/${modulo}/${nombreSeguro}`;
}
