import { prisma } from '../src/database/prisma.js';
import { codigoTotp } from '../src/shared/totp.js';

async function check2fa() {
  const admin = await prisma.usuario.findUnique({ where: { email: 'administrador@codenexus.test' } });
  const contador = await prisma.usuario.findUnique({ where: { email: 'contador@codenexus.test' } });
  console.log('ADMINISTRADOR:', {
    email: admin?.email,
    totpActivo: admin?.totpActivo,
    totpSecreto: admin?.totpSecreto,
    codigoActual: admin?.totpSecreto ? codigoTotp(admin.totpSecreto) : null
  });
  console.log('CONTADOR:', {
    email: contador?.email,
    totpActivo: contador?.totpActivo,
    totpSecreto: contador?.totpSecreto,
  });
}

check2fa().finally(() => prisma.$disconnect());
