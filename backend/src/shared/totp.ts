import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** TOTP segun RFC 6238 (HMAC-SHA1, 6 digitos, paso de 30 s): compatible con Google/Microsoft Authenticator. */

const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export const base32Codificar = (buf: Buffer): string => {
  let bits = 0;
  let valor = 0;
  let salida = '';
  for (const byte of buf) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      salida += ALFABETO[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) salida += ALFABETO[(valor << (5 - bits)) & 31];
  return salida;
};

export const base32Decodificar = (texto: string): Buffer => {
  let bits = 0;
  let valor = 0;
  const bytes: number[] = [];
  for (const c of texto.replace(/=+$/, '').toUpperCase()) {
    const idx = ALFABETO.indexOf(c);
    if (idx < 0) throw new Error('Base32 invalido');
    valor = (valor << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
};

export const generarSecreto = (): string => base32Codificar(randomBytes(20));

export const codigoTotp = (secretoBase32: string, tiempoMs: number = Date.now(), digitos = 6, paso = 30): string => {
  const contador = BigInt(Math.floor(tiempoMs / 1000 / paso));
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(contador);
  const hmac = createHmac('sha1', base32Decodificar(secretoBase32)).update(buf).digest();
  const ultimoByte = hmac[hmac.length - 1] ?? 0;
  const offset = ultimoByte & 0x0f;
  const b0 = hmac[offset] ?? 0;
  const b1 = hmac[offset + 1] ?? 0;
  const b2 = hmac[offset + 2] ?? 0;
  const b3 = hmac[offset + 3] ?? 0;
  const bin = ((b0 & 0x7f) << 24) | (b1 << 16) | (b2 << 8) | b3;
  return String(bin % 10 ** digitos).padStart(digitos, '0');
};

/** Acepta el codigo del paso actual y el anterior/siguiente (tolerancia de reloj de +-30 s). */
export const verificarTotp = (secretoBase32: string, codigo: string, tiempoMs: number = Date.now()): boolean => {
  if (!/^\d{6}$/.test(codigo)) return false;
  const recibido = Buffer.from(codigo);
  return [-1, 0, 1].some((d) => {
    const esperado = Buffer.from(codigoTotp(secretoBase32, tiempoMs + d * 30_000));
    return timingSafeEqual(recibido, esperado);
  });
};

export const urlOtpauth = (secreto: string, cuenta: string, emisor = 'SIGFAR'): string =>
  `otpauth://totp/${encodeURIComponent(emisor)}:${encodeURIComponent(cuenta)}?secret=${secreto}&issuer=${encodeURIComponent(emisor)}&algorithm=SHA1&digits=6&period=30`;
