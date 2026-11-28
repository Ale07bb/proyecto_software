// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'coverage', 'scripts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }],
      'no-console': 'warn',
      // Clean code (docs/CLEAN_CODE.md): mismas reglas que el backend.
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
    },
  },
  // Unico lugar del frontend que escribe en la consola (solo en desarrollo).
  { files: ['src/observabilidad/reportar.ts'], rules: { 'no-console': 'off' } },
  // Las paginas no llaman a fetch directamente: usan la capa src/api.
  {
    files: ['src/pages/**/*.{ts,tsx}', 'src/components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': ['error', { name: 'fetch', message: 'Use los clientes de src/api.' }],
    },
  },
  // Las pruebas agrupan muchos casos: los limites de tamano no aplican.
  { files: ['**/*.test.{ts,tsx}'], rules: { 'max-lines-per-function': 'off', 'max-lines': 'off' } },
);
