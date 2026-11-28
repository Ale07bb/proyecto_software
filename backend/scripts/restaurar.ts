import 'dotenv/config';
import { prisma } from '../src/database/prisma.js';
import { crearRespaldoRepository } from '../src/repositories/respaldo.repository.js';
import { RespaldoService } from '../src/services/respaldo.service.js';
import { loggerDe } from '../src/config/logger.js';

const log = loggerDe('restaurar-job');

async function main() {
  const idStr = process.argv[2];
  const repo = crearRespaldoRepository(prisma);
  const service = new RespaldoService({ respaldos: repo, log });

  if (!idStr) {
    const lista = await service.listar();
    log.info({ total: lista.length }, 'Respaldos disponibles para restauración');
    for (const r of lista) {
      log.info(`[${r.id}] ${r.archivo} - ${r.tamanioBytes} bytes - Estado: ${r.estado} - Creado: ${r.fechaCreacion}`);
    }
    log.info('Para restaurar ejecute: npx tsx scripts/restaurar.ts <id_respaldo>');
    await prisma.$disconnect();
    return;
  }

  const id = Number(idStr);
  log.info({ id }, 'Iniciando verificación y restauración de respaldo...');
  const res = await service.restaurar(id);
  log.info({ res }, 'Restauración completada y verificada');

  await prisma.$disconnect();
}

main().catch(async (err) => {
  log.error({ err }, 'Error ejecutando restauración');
  await prisma.$disconnect();
  process.exit(1);
});
