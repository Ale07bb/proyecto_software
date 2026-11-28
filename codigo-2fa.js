/**
 * Generador en tiempo real del código 2FA TOTP para el Administrador de SIGFAR
 * Uso: node codigo-2fa.js
 */
const { createHmac } = require('node:crypto');

const SECRETO = 'TXQB3B6JIADZXKKVPV7GZM2OCH2SX7OC';
const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Decodificar(texto) {
  let bits = 0, valor = 0;
  const bytes = [];
  for (const c of texto.replace(/=+$/, '').toUpperCase()) {
    const idx = ALFABETO.indexOf(c);
    if (idx < 0) throw new Error('Base32 inválido');
    valor = (valor << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function obtenerCodigoTotp(secreto, tiempoMs = Date.now()) {
  const contador = BigInt(Math.floor(tiempoMs / 1000 / 30));
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(contador);
  const hmac = createHmac('sha1', base32Decodificar(secreto)).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const bin = ((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
  return String(bin % 1000000).padStart(6, '0');
}

function mostrar() {
  const ahora = Date.now();
  const segundosRestantes = 30 - (Math.floor(ahora / 1000) % 30);
  const codigo = obtenerCodigoTotp(SECRETO, ahora);
  console.clear?.();
  console.log('═════════════════════════════════════════════════════════');
  console.log(' 🔐 SIGFAR — CÓDIGO DE DOBLE AUTENTICACIÓN (2FA)');
  console.log(' Usuario:  administrador@codenexus.test');
  console.log(` CÓDIGO:   >>>  ${codigo}  <<<`);
  console.log(` Válido:   ${segundosRestantes} segundos restantes`);
  console.log(' Secreto:  ' + SECRETO);
  console.log('═════════════════════════════════════════════════════════');
}

mostrar();
