import { expect, test } from 'vitest';
import packageJson from '../package.json' with { type: 'json' };
import { SERVER_INFO } from '../src/index.ts';

test('the server identity matches the package', () => {
  expect(SERVER_INFO).toEqual({ name: packageJson.name, version: packageJson.version });
});
