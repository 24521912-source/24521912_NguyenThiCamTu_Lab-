import { expect, test } from 'vitest';
import { boundedText, redact } from '../src/security/redact.ts';

// Fixtures are assembled at run time, so the file holds no token-shaped literal.
test.each([
  ['GitHub token', `ghs_${'Ab1'.repeat(12)}`],
  ['fine-grained GitHub token', `github_pat_${'Ab1_'.repeat(10)}`],
  ['Google API key', `AIza${'x'.repeat(35)}`],
  ['AWS key', `AKIA${'A1'.repeat(8)}`],
  ['provider key', `sk-${'a1'.repeat(12)}`],
  ['JWT', `eyJ${'a'.repeat(20)}.${'b'.repeat(20)}.${'c'.repeat(20)}`],
  ['bearer header', `Bearer ${'a1'.repeat(12)}`],
  ['private key', `-----BEGIN RSA ${'PRIVATE'} KEY-----\n${'abc'.repeat(9)}\n-----END RSA ${'PRIVATE'} KEY-----`],
  ['cut private key', `-----BEGIN ${'PRIVATE'} KEY-----\n${'abc'.repeat(9)}`],
])('redacts a %s', (_name, secret) => {
  expect(redact(`before ${secret}`)).toBe('before [REDACTED]');
});

test('redacts assigned credentials and URL passwords but keeps the name', () => {
  expect(redact('api_key="s3cr3t-value-1"')).toBe('api_key="[REDACTED]"');
  expect(redact('mongodb://user:hunter22@db.example/app')).toBe('mongodb://user:***@db.example/app');
});

test('keeps ordinary text and is idempotent', () => {
  const text = 'button "Save task" [level=1] at /src/App.tsx:12';
  expect(redact(text)).toBe(text);
  const once = redact('token=abcdefghijkl');
  expect(redact(once)).toBe(once);
});

test('removes invisible and bidirectional characters', () => {
  expect(redact('a\u202eb\u200bc\u0000d\re')).toBe('abcde');
});

test('redacts before it shortens', () => {
  const text = boundedText(`${'x'.repeat(20)} ghp_${'a1'.repeat(18)}`, 30);
  expect(text).toHaveLength(30);
  expect(text).not.toContain('ghp_');
});
