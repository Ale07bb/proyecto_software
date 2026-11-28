import { defineConfig } from 'vitest/config';
import { urlDePruebas } from './tests-db/setup-global.js';

// Pruebas de integracion contra PostgreSQL REAL, en una base propia (sigfar_test) que se crea, migra y siembra sola.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests-db/**/*.test.ts'],
    testTimeout: 30_000,
    fileParallelism: false,
    globalSetup: ['./tests-db/setup-global.ts'],
    env: { DATABASE_URL: urlDePruebas(), LOG_TO_FILE: 'false' },
  },
});
