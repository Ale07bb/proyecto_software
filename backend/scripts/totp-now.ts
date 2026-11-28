import 'dotenv/config';
import { prisma } from '../src/database/prisma.js';
import { codigoTotp } from '../src/shared/totp.js';

const SECRETO_POR_DEFECTO = 'TXQB3B6JIADZXKKVPV7GZM2OCH2SX7OC';
const CORREO_ADMIN = 'administrador@codenexus.test';

async function obtenerSecreto(): Promise<string> {
  try {
    const admin = await prisma.usuario.findUnique({ where: { email: CORREO_ADMIN } });
    if (admin?.totpSecreto) {
      return admin.totpSecreto;
    }
  } catch {
    // Si la base de datos no responde, usamos el secreto establecido en seed
  }
  return SECRETO_POR_DEFECTO;
}

async function main(): Promise<void> {
  const secreto = await obtenerSecreto();
  const ahora = Date.now();
  const segundoActual = Math.floor(ahora / 1000);
  const segundosRestantes = 30 - (segundoActual % 30);
  const codigoActual = codigoTotp(secreto, ahora);
  const codigoSiguiente = codigoTotp(secreto, ahora + 30_000);

  const horaLocal = new Date(ahora).toLocaleTimeString('es-BO', { timeZone: 'America/La_Paz', hour12: true });

  console.log('\n======================================================');
  console.log('   🔐 SIGFAR — GENERADOR DE DOBLE FACTOR (TOTP 2FA)   ');
  console.log('======================================================');
  console.log(`Usuario:             ${CORREO_ADMIN}`);
  console.log(`Hora Local:          ${horaLocal} (UTC-4)`);
  console.log('------------------------------------------------------');
  console.log(`▶ CÓDIGO ACTUAL:     [ ${codigoActual} ]`);
  console.log(`⏳ Segundos vigentes: ${segundosRestantes} s`);
  console.log(`⏩ Código siguiente:  [ ${codigoSiguiente} ]`);
  console.log('------------------------------------------------------');
  console.log('Norma:               RFC 6238 (HMAC-SHA1, 6 dígitos, 30 s)');
  console.log('Ventana aceptada:    ±30 s (actual, anterior y siguiente)');
  console.log('======================================================\n');
}

main().finally(async () => {
  try {
    await prisma.$disconnect();
  } catch {
    // ignorar error de cierre
  }
});
