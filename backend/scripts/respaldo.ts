import 'dotenv/config';
import { prisma } from '../src/database/prisma.js';
import { crearRespaldoRepository } from '../src/repositories/respaldo.repository.js';
import { RespaldoService } from '../src/services/respaldo.service.js';
import { loggerDe } from '../src/config/logger.js';

const log = loggerDe('respaldo-job');

async function main() {
  const repo = crearRespaldoRepository(prisma);
  const service = new RespaldoService({ respaldos: repo, log });

  log.info('Iniciando tarea programada de respaldo diario...');
  const respaldo = await service.generarRespaldo({ tipo: 'COMPLETO' });
  log.info({ id: respaldo.id, archivo: respaldo.archivo, bytes: respaldo.tamanioBytes, expira: respaldo.expiraEn }, 'Respaldo generado exitosamente');

  const purgados = await service.depurarExpirados();
  if (purgados > 0) {
    log.info({ purgados }, 'Respaldos expirados (>30 días) eliminados conforme a política de retención');
  }

  await prisma.$disconnect();
}

main().catch(async (err) => {
  log.error({ err }, 'Error ejecutando tarea de respaldo');
  await prisma.$disconnect();
  process.exit(1);
});
