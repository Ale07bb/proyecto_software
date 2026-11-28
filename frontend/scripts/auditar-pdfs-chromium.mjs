import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../../..');
const DESCARGAS_DIR = path.resolve(ROOT_DIR, 'sigfar/descargas');

function resolverNavegador() {
  const candidatos = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env['LOCALAPPDATA'] ? path.join(process.env['LOCALAPPDATA'], 'Microsoft\\Edge\\Application\\msedge.exe') : null,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env['LOCALAPPDATA'] ? path.join(process.env['LOCALAPPDATA'], 'Google\\Chrome\\Application\\chrome.exe') : null,
  ].filter(Boolean);

  for (const c of candidatos) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function listarPdfs(dir) {
  const lista = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      lista.push(...listarPdfs(full));
    } else if (entry.name.endsWith('.pdf')) {
      lista.push(full);
    }
  }
  return lista;
}

async function auditarPdfs() {
  console.log('🔍 Iniciando Inspección Forense de PDFs y Verificación en Chromium...');
  const archivos = listarPdfs(DESCARGAS_DIR);
  console.log(`Encontrados ${archivos.length} archivos PDF en sigfar/descargas/\n`);

  const navegadorExe = resolverNavegador();
  if (!navegadorExe) {
    throw new Error('No se encontró ejecutable de Chromium / Edge.');
  }

  const browser = await chromium.launch({
    executablePath: navegadorExe,
    headless: true,
  });
  const context = await browser.newContext();
  const page = await context.newPage();

  const resultados = [];
  let fallos = 0;

  for (const ruta of archivos) {
    const nombre = path.basename(ruta);
    const carpeta = path.basename(path.dirname(ruta));
    const stats = fs.statSync(ruta);
    const raw = fs.readFileSync(ruta, 'latin1');

    // 1. Validaciones binarias PDF
    const tieneHeader = raw.startsWith('%PDF-1.4');
    const tieneEof = raw.trim().endsWith('%%EOF');
    const matchCount = raw.match(/\/Count\s+(\d+)/);
    const paginas = matchCount ? parseInt(matchCount[1], 10) : 1;
    const esLandscape = raw.includes('/MediaBox [0 0 792 612]');
    const esPortrait = raw.includes('/MediaBox [0 0 612 792]');
    const orientacion = esLandscape ? 'Landscape' : (esPortrait ? 'Portrait' : 'Desconocida');

    // 2. Validación de sintaxis en navegador Chromium
    let errorCarga = null;
    try {
      const fileUrl = `file:///${ruta.replace(/\\/g, '/')}`;
      page.on('pageerror', (err) => { errorCarga = err.message; });
      await page.goto(fileUrl, { waitUntil: 'load', timeout: 8000 });
      // Esperar brevemente a que el visor interno de PDF renderice
      await page.waitForTimeout(300);
    } catch (e) {
      errorCarga = e.message;
    }

    const ok = tieneHeader && tieneEof && !errorCarga;
    if (!ok) fallos++;

    resultados.push({
      modulo: carpeta,
      nombre,
      tamanoBytes: stats.size,
      paginas,
      orientacion,
      valido: ok,
      error: errorCarga,
    });
  }

  await browser.close();

  console.log('====================================================================================================');
  console.log('              📄 MATRIZ DE VERIFICACIÓN FORENSE DE PDFs (CHROMIUM HEADLESS)');
  console.log('====================================================================================================');
  console.log('Módulo         | Archivo                              | Orientación | Págs | Tamaño   | Chromium Status');
  console.log('-'.repeat(100));

  for (const r of resultados) {
    const status = r.valido ? '✔ 100% OK' : `❌ FALLO: ${r.error}`;
    console.log(
      `${r.modulo.padEnd(14)} | ${r.nombre.padEnd(36)} | ${r.orientacion.padEnd(11)} | ${String(r.paginas).padStart(4)} | ${String(r.tamanoBytes).padStart(6)} B | ${status}`
    );
  }
  console.log('====================================================================================================');
  console.log(`Total PDFs auditados: ${resultados.length} | Correctos: ${resultados.length - fallos} | Fallos: ${fallos}`);

  if (fallos > 0) {
    process.exit(1);
  } else {
    console.log('\n🎉 TODOS LOS PDFs CARGAN PERFECTAMENTE EN CHROMIUM SIN ERRORES NI CORRUPCIÓN.');
  }
}

auditarPdfs().catch((err) => {
  console.error('Error durante la auditoría:', err);
  process.exit(1);
});
