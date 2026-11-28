import { describe, expect, it } from 'vitest';
import { base32Codificar, codigoTotp, generarSecreto, verificarTotp } from '../src/shared/totp.js';
import { passwordSchema } from '../src/shared/password.js';

// Vectores de prueba oficiales del RFC 6238 (secreto ASCII "12345678901234567890", SHA-1, 8 digitos).
const SECRETO_RFC = base32Codificar(Buffer.from('12345678901234567890'));

describe('TOTP (RFC 6238)', () => {
  it.each([
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
  ])('vector oficial t=%i', (t, esperado) => {
    expect(codigoTotp(SECRETO_RFC, t * 1000, 8)).toBe(esperado);
  });

  it('acepta el codigo actual y tolera +-30 s, pero no mas', () => {
    const s = generarSecreto();
    const t = 1_700_000_000_000;
    const c = codigoTotp(s, t);
    expect(verificarTotp(s, c, t)).toBe(true);
    expect(verificarTotp(s, c, t + 30_000)).toBe(true);
    expect(verificarTotp(s, c, t - 30_000)).toBe(true);
    expect(verificarTotp(s, c, t + 120_000)).toBe(false);
  });

  it('rechaza codigos con formato invalido', () => {
    const s = generarSecreto();
    expect(verificarTotp(s, '12345')).toBe(false);
    expect(verificarTotp(s, 'abcdef')).toBe(false);
  });
});

describe('Politica de contrasenas', () => {
  it('acepta una contrasena robusta', () => {
    expect(passwordSchema.safeParse('Clave#Segura2026').success).toBe(true);
  });
  it.each(['corta1!A', 'sinmayuscula1!aa', 'SINMINUSCULA1!AA', 'SinNumero!!!!aa', 'SinSimbolo1234Aa'])('rechaza %s', (p) => {
    expect(passwordSchema.safeParse(p).success).toBe(false);
  });
});
