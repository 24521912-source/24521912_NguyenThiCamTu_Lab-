import { describe, expect, it } from 'vitest';
import { PLAYWRIGHT_ALLOWLIST, DEVTOOLS_ALLOWLIST } from '../../src/config/policy.ts';
import { assertApprovedUrl, checkToolCall, PolicyViolation, truncate } from '../../src/security/policy.ts';

const origins = ['http://127.0.0.1:4173'];

describe('assertApprovedUrl', () => {
  it('accepts the exact approved origin', () => {
    expect(assertApprovedUrl('http://127.0.0.1:4173/index.html', origins)).toBe('http://127.0.0.1:4173/index.html');
  });

  it.each([
    'http://127.0.0.1:9999/',
    'http://localhost:4173/',
    'https://example.com/',
    'file:///C:/Windows/win.ini',
    'javascript:alert(1)',
    'data:text/html,hi',
    'http://user:pw@127.0.0.1:4173/',
    'not a url',
  ])('rejects %s', (raw) => {
    expect(() => assertApprovedUrl(raw, origins)).toThrow(PolicyViolation);
  });
});

describe('checkToolCall', () => {
  it('rejects tools that are not allowlisted, even if the model asks politely', () => {
    for (const name of ['browser_evaluate', 'browser_run_code_unsafe', 'browser_file_upload', 'browser_click', 'evaluate_script', 'upload_file', '__proto__', 'toString']) {
      expect(() => checkToolCall({ ...PLAYWRIGHT_ALLOWLIST, ...DEVTOOLS_ALLOWLIST }, origins, name, {})).toThrow(/not allowlisted/);
    }
  });

  it('rejects unknown or mistyped arguments (strict schemas)', () => {
    expect(() => checkToolCall(PLAYWRIGHT_ALLOWLIST, origins, 'browser_snapshot', { filename: 'C:/x.md' })).toThrow(/Invalid arguments/);
    expect(() => checkToolCall(PLAYWRIGHT_ALLOWLIST, origins, 'browser_console_messages', { level: 'all' })).toThrow(/Invalid arguments/);
    expect(() => checkToolCall(DEVTOOLS_ALLOWLIST, origins, 'performance_start_trace', { pageId: 1, reload: true, autoStop: true, filePath: 'x.json' })).toThrow(/Invalid arguments/);
    expect(() => checkToolCall(DEVTOOLS_ALLOWLIST, origins, 'list_console_messages', { pageId: '1' })).toThrow(/Invalid arguments/);
  });

  it('applies origin checks to URL fields', () => {
    expect(() => checkToolCall(PLAYWRIGHT_ALLOWLIST, origins, 'browser_navigate', { url: 'https://evil.example/' })).toThrow(/not approved/);
    expect(checkToolCall(DEVTOOLS_ALLOWLIST, origins, 'new_page', { url: 'http://127.0.0.1:4173/' })).toEqual({ url: 'http://127.0.0.1:4173/' });
  });
});

describe('truncate', () => {
  it('bounds output and reports the cut', () => {
    expect(truncate('abcdef', 3)).toBe('abc\n[truncated 3 chars]');
    expect(truncate('abc', 3)).toBe('abc');
  });
});
