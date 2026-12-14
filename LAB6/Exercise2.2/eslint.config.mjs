import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['node_modules/**', 'coverage/**', 'reports/**', '.qa-work/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['fixtures/app/**/*.js'],
    languageOptions: { globals: { console: 'readonly', fetch: 'readonly', document: 'readonly' } },
  },
);
