import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const BASE_URL = 'http://127.0.0.1:3000/api';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DESCARGAS_ROOT = path.resolve(__dirname, '../../descargas');

interface TestResult {
  rol: string;
  modulo: string;
  formato: string;
  endpoint: string;
  status: number;
  magicValido: boolean;
  archivoLocal: string | null;
  existeEnDisco: boolean;
  tamanoBytes: number;
}

function generarTotp(secret: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secret) {
    const val = alphabet.indexOf(c);
    if (val !== -1) bits += val.toString(2).padStart(5, '0');
  }
  let hex = '';
  for (let i = 0; i + 4 <= bits.length; i += 4) {
    hex += parseInt(bits.substr(i, 4), 2).toString(16);
  }
  const key = Buffer.from(hex, 'hex');
  const epoch = Math.floor(Date.now() / 30000);
  const timeBuf = Buffer.alloc(8);
  timeBuf.writeBigInt64BE(BigInt(epoch));
  const hmac = crypto.createHmac('sha1', key).update(timeBuf).digest();
  const offset = hmac[hmac.length - 1]! & 0xf;
  const otp = ((hmac.readUInt32BE(offset) & 0x7fffffff) % 1000000).toString().padStart(6, '0');
  return otp;
}

async function enrolar2Fa(tokenTemporal: string): Promise<string> {
  const actRes = await fetch(`${BASE_URL}/auth/2fa/activar`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTemporal}` },
  });
  const actData = (await actRes.json()) as { secreto: string };
  const code = generarTotp(actData.secreto);
  const confRes = await fetch(`${BASE_URL}/auth/2fa/confirmar`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenTemporal}`,
    },
    body: JSON.stringify({ codigo: code }),
  });
  const confData = (await confRes.json()) as { token: string };
  return confData.token;
}

async function loginUsuario(email: string, pass: string, totpSecret?: string): Promise<string> {
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: pass }),
  });
  const data = (await res.json()) as { estado: string; token?: string; tokenTemporal?: string };
  if (data.estado === 'OK' && data.token) return data.token;
  if (data.estado === 'REQUIERE_ENROLAR_2FA' && data.tokenTemporal) {
    return enrolar2Fa(data.tokenTemporal);
  }
  if (data.estado === 'REQUIERE_2FA' && data.tokenTemporal && totpSecret) {
    const code = generarTotp(totpSecret);
    const res2 = await fetch(`${BASE_URL}/auth/2fa/verificar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${data.tokenTemporal}`,
      },
      body: JSON.stringify({ codigo: code }),
    });
    const data2 = (await res2.json()) as { token: string };
    return data2.token;
  }
  throw new Error(`Login fallido para ${email}: ${JSON.stringify(data)}`);
}

interface DescargaOpts {
  token: string;
  rol: string;
  modulo: string;
  formato: 'pdf' | 'xlsx' | 'csv';
  endpoint: string;
}

async function probarDescarga(opts: DescargaOpts): Promise<TestResult> {
  const { token, rol, modulo, formato, endpoint } = opts;
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const status = res.status;
  if (!res.ok) {
    const txt = await res.text();
    console.error(`❌ Falló ${endpoint} con status ${status}:`, txt);
    return {
      rol,
      modulo,
      formato,
      endpoint,
      status,
      magicValido: false,
      archivoLocal: null,
      existeEnDisco: false,
      tamanoBytes: 0,
    };
  }

  const buf = Buffer.from(await res.arrayBuffer());
  const archivoLocal = res.headers.get('X-Archivo-Local');

  let magicValido = false;
  if (formato === 'pdf') {
    const magic = buf.slice(0, 5).toString('ascii');
    const hasEof = buf.toString('latin1').includes('%%EOF');
    magicValido = magic === '%PDF-' && hasEof;
  } else {
    // xlsx/csv debe tener BOM UTF-8
    magicValido = buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
  }

  let existeEnDisco = false;
  if (archivoLocal) {
    const absPath = path.resolve(process.cwd(), archivoLocal);
    const altPath = path.resolve(DESCARGAS_ROOT, archivoLocal.replace(/^sigfar\/descargas\//, ''));
    existeEnDisco = fs.existsSync(absPath) || fs.existsSync(altPath);
  }

  return {
    rol,
    modulo,
    formato,
    endpoint,
    status,
    magicValido,
    archivoLocal,
    existeEnDisco,
    tamanoBytes: buf.length,
  };
}

async function main() {
  console.log('🚀 Iniciando Auditoría y Verificación de Descargas Multi-Rol...');
  const resultados: TestResult[] = [];

  // 1. Rol: ADMINISTRADOR
  console.log('\n[1/4] Probando Rol ADMINISTRADOR...');
  const tokenAdmin = await loginUsuario('administrador@codenexus.test', 'Cambiar#2026Dev', 'TXQB3B6JIADZXKKVPV7GZM2OCH2SX7OC');
  resultados.push(await probarDescarga({ token: tokenAdmin, rol: 'ADMINISTRADOR', modulo: 'reportes', formato: 'pdf', endpoint: '/reportes/ventas?formato=pdf' }));
  resultados.push(await probarDescarga({ token: tokenAdmin, rol: 'ADMINISTRADOR', modulo: 'reportes', formato: 'xlsx', endpoint: '/reportes/ventas?formato=xlsx' }));
  resultados.push(await probarDescarga({ token: tokenAdmin, rol: 'ADMINISTRADOR', modulo: 'reportes', formato: 'pdf', endpoint: '/reportes/proveedores?formato=pdf' }));
  resultados.push(await probarDescarga({ token: tokenAdmin, rol: 'ADMINISTRADOR', modulo: 'reportes', formato: 'xlsx', endpoint: '/reportes/proveedores?formato=xlsx' }));

  // 2. Rol: ENCARGADO_BODEGA
  console.log('[2/4] Probando Rol ENCARGADO_BODEGA...');
  const tokenBodega = await loginUsuario('encargado.bodega@codenexus.test', 'Cambiar#2026Dev');
  resultados.push(await probarDescarga({ token: tokenBodega, rol: 'ENCARGADO_BODEGA', modulo: 'reportes', formato: 'pdf', endpoint: '/reportes/rotacion?formato=pdf' }));
  resultados.push(await probarDescarga({ token: tokenBodega, rol: 'ENCARGADO_BODEGA', modulo: 'reportes', formato: 'xlsx', endpoint: '/reportes/rotacion?formato=xlsx' }));
  resultados.push(await probarDescarga({ token: tokenBodega, rol: 'ENCARGADO_BODEGA', modulo: 'reportes', formato: 'pdf', endpoint: '/reportes/inventario-mensual?formato=pdf' }));
  resultados.push(await probarDescarga({ token: tokenBodega, rol: 'ENCARGADO_BODEGA', modulo: 'reportes', formato: 'xlsx', endpoint: '/reportes/inventario-mensual?formato=xlsx' }));
  resultados.push(await probarDescarga({ token: tokenBodega, rol: 'ENCARGADO_BODEGA', modulo: 'transferencias', formato: 'pdf', endpoint: '/transferencias/1/guia?formato=pdf' }));

  // 3. Rol: CONTADOR
  console.log('[3/4] Probando Rol CONTADOR...');
  const tokenConta = await loginUsuario('contador@codenexus.test', 'Cambiar#2026Dev', 'XNQEO6GIAUDABMIVHGKR534MTYNMY2QV');
  resultados.push(await probarDescarga({ token: tokenConta, rol: 'CONTADOR', modulo: 'contabilidad', formato: 'pdf', endpoint: '/contabilidad/libro-diario?formato=pdf' }));
  resultados.push(await probarDescarga({ token: tokenConta, rol: 'CONTADOR', modulo: 'contabilidad', formato: 'xlsx', endpoint: '/contabilidad/libro-diario?formato=xlsx' }));
  resultados.push(await probarDescarga({ token: tokenConta, rol: 'CONTADOR', modulo: 'contabilidad', formato: 'pdf', endpoint: '/contabilidad/libro-mayor?formato=pdf' }));
  resultados.push(await probarDescarga({ token: tokenConta, rol: 'CONTADOR', modulo: 'contabilidad', formato: 'xlsx', endpoint: '/contabilidad/libro-mayor?formato=xlsx' }));
  resultados.push(await probarDescarga({ token: tokenConta, rol: 'CONTADOR', modulo: 'contabilidad', formato: 'pdf', endpoint: '/contabilidad/balance-comprobacion?formato=pdf' }));
  resultados.push(await probarDescarga({ token: tokenConta, rol: 'CONTADOR', modulo: 'contabilidad', formato: 'xlsx', endpoint: '/contabilidad/balance-comprobacion?formato=xlsx' }));
  resultados.push(await probarDescarga({ token: tokenConta, rol: 'CONTADOR', modulo: 'contabilidad', formato: 'pdf', endpoint: '/contabilidad/balance-general?gestionId=2026&formato=pdf' }));
  resultados.push(await probarDescarga({ token: tokenConta, rol: 'CONTADOR', modulo: 'contabilidad', formato: 'xlsx', endpoint: '/contabilidad/balance-general?gestionId=2026&formato=xlsx' }));
  resultados.push(await probarDescarga({ token: tokenConta, rol: 'CONTADOR', modulo: 'contabilidad', formato: 'pdf', endpoint: '/contabilidad/estado-resultados?gestionId=2026&formato=pdf' }));
  resultados.push(await probarDescarga({ token: tokenConta, rol: 'CONTADOR', modulo: 'contabilidad', formato: 'xlsx', endpoint: '/contabilidad/estado-resultados?gestionId=2026&formato=xlsx' }));
  resultados.push(await probarDescarga({ token: tokenConta, rol: 'CONTADOR', modulo: 'contabilidad', formato: 'pdf', endpoint: '/contabilidad/flujo-caja?gestionId=2026&formato=pdf' }));
  resultados.push(await probarDescarga({ token: tokenConta, rol: 'CONTADOR', modulo: 'contabilidad', formato: 'xlsx', endpoint: '/contabilidad/flujo-caja?gestionId=2026&formato=xlsx' }));
  resultados.push(await probarDescarga({ token: tokenConta, rol: 'CONTADOR', modulo: 'reportes', formato: 'pdf', endpoint: '/reportes/fiscal?mes=11&anio=2026&formato=pdf' }));
  resultados.push(await probarDescarga({ token: tokenConta, rol: 'CONTADOR', modulo: 'reportes', formato: 'xlsx', endpoint: '/reportes/fiscal?mes=11&anio=2026&formato=xlsx' }));

  // 4. Rol: AUXILIAR_FARMACIA (Cajero)
  console.log('[4/4] Probando Rol AUXILIAR_FARMACIA (Cajero)...');
  const tokenCajero = await loginUsuario('auxiliar.farmacia@codenexus.test', 'Cambiar#2026Dev');
  resultados.push(await probarDescarga({ token: tokenCajero, rol: 'AUXILIAR_FARMACIA', modulo: 'ventas', formato: 'pdf', endpoint: '/ventas/1/comprobante?formato=pdf' }));

  console.log('\n========================================================================================');
  console.log('         📊 MATRIZ DE AUDITORÍA DE DESCARGAS MULTI-ROL (SIGFAR)');
  console.log('========================================================================================');
  console.log('Rol                 | Módulo         | Formato | Status | Magic/BOM | En Disco | Tamaño  | Archivo Local');
  console.log('-'.repeat(110));

  let fallos = 0;
  for (const r of resultados) {
    const magicStr = r.magicValido ? '✔ VÁLIDO' : '❌ ERROR';
    const discoStr = r.existeEnDisco ? '✔ SÍ' : '❌ NO';
    const ok = r.status === 200 && r.magicValido && r.existeEnDisco;
    if (!ok) fallos++;
    console.log(
      `${r.rol.padEnd(19)} | ${r.modulo.padEnd(14)} | ${r.formato.padEnd(7)} | ${String(r.status).padEnd(6)} | ${magicStr.padEnd(9)} | ${discoStr.padEnd(8)} | ${String(r.tamanoBytes).padStart(6)} B | ${r.archivoLocal ?? 'N/A'}`
    );
  }
  console.log('========================================================================================');
  console.log(`Total Casos Probados: ${resultados.length} | Éxitos: ${resultados.length - fallos} | Fallos: ${fallos}`);

  if (fallos > 0) {
    console.error(`❌ La auditoría detectó ${fallos} fallos.`);
    process.exit(1);
  } else {
    console.log('🎉 AUDITORÍA DE DESCARGAS MULTI-ROL 100% PASS (Cero NO_AUTENTICADO).');
    process.exit(0);
  }
}

main().catch((err) => {
  console.error('Error no controlado en auditoría:', err);
  process.exit(1);
});
