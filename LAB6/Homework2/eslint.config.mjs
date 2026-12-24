import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['node_modules/**', 'dist/**', 'coverage/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { rules: { '@typescript-eslint/no-explicit-any': 'error' } },
  // stdout is the MCP protocol channel, so server-side code may only log to stderr.
  { files: ['src/**/*.ts'], ignores: ['src/host/**'], rules: { 'no-console': ['error', { allow: ['error'] }] } },
);
