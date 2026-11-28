// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

const RULE = '@typescript-eslint/no-restricted-imports';

/** @param {string} message */
const dbPatterns = (message) => [
  { group: ['@prisma/client'], message, allowTypeImports: true },
  { group: ['**/database/*', '**/repositories/*'], message, allowTypeImports: true },
];

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'coverage', 'prisma/migrations'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  prettier,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
      'no-console': 'warn',
      // Clean code: funciones pequenas, planas y con pocos parametros (ver docs/CLEAN_CODE.md).
      complexity: ['warn', 10],
      'max-depth': ['warn', 3],
      'max-params': ['warn', 4],
      'max-lines-per-function': ['warn', { max: 60, skipBlankLines: true, skipComments: true }],
      'max-lines': ['warn', { max: 300, skipBlankLines: true, skipComments: true }],
      'no-nested-ternary': 'warn',
      'no-else-return': 'warn',
      'prefer-const': 'error',
      'no-var': 'error',
      eqeqeq: ['error', 'always'],
      curly: ['error', 'multi-line'],
      'no-param-reassign': 'warn',
    },
  },
  // Arquitectura por capas: routes -> controllers -> services -> repositories.
  // Controllers: sin logica de negocio ni consultas directas (solo pueden importar TIPOS de las capas inferiores).
  {
    files: ['src/controllers/**/*.ts'],
    rules: {
      [RULE]: ['error', { patterns: [...dbPatterns('Los controllers no consultan datos.'), { group: ['**/services/*'], message: 'El service se recibe por inyeccion; solo se importa su tipo.', allowTypeImports: true }] }],
    },
  },
  // Services: logica de negocio; no conocen HTTP ni Prisma (solo tipos).
  {
    files: ['src/services/**/*.ts'],
    rules: {
      [RULE]: ['error', { patterns: [...dbPatterns('Los services acceden a datos solo mediante repositories (por inyeccion).'), { group: ['express'], message: 'Los services no conocen HTTP.' }] }],
    },
  },
  // Repositories: solo acceso a datos.
  {
    files: ['src/repositories/**/*.ts'],
    rules: {
      [RULE]: ['error', { patterns: [{ group: ['express', '**/services/*', '**/controllers/*'], message: 'Los repositories solo acceden a datos.' }] }],
    },
  },
  { files: ['src/server.ts', 'prisma/seed.ts', 'src/config/logger.ts', 'scripts/**', 'prisma/**'], rules: { 'no-console': 'off' } },
  // Las pruebas agrupan muchos casos en un describe: los limites de tamano no aplican.
  { files: ['tests/**', 'tests-db/**', 'prisma/**'], rules: { 'max-lines-per-function': 'off', 'max-lines': 'off' } },
);
