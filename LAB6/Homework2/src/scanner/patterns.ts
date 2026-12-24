export type Severity = 'critical' | 'high' | 'medium' | 'low';

/** Values with a recognizable format. They are matched on every line of every scanned text file. */
export const TOKEN_RULES: ReadonlyArray<{ id: string; severity: Severity; pattern: RegExp }> = [
  { id: 'aws-access-key-id', severity: 'critical', pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { id: 'stripe-secret-key', severity: 'critical', pattern: /\b[sr]k_(?:live|test)_[0-9A-Za-z]{16,}\b/g },
  { id: 'google-api-key', severity: 'high', pattern: /\bAIza[0-9A-Za-z_-]{35}/g },
  { id: 'github-token', severity: 'critical', pattern: /\bgh[pousr]_[0-9A-Za-z]{36,}\b/g },
  { id: 'llm-provider-key', severity: 'critical', pattern: /\bsk-(?:ant-|proj-)?[0-9A-Za-z_-]{20,}/g },
  { id: 'private-key-block', severity: 'critical', pattern: /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/g },
  { id: 'connection-string-password', severity: 'critical', pattern: /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@"'`]+:[^\s:/@"'`<$]+@[^\s"'`]+/g },
  { id: 'obsolete-heroku-url', severity: 'low', pattern: /\bhttps?:\/\/[a-z0-9-]+\.herokuapp\.com\b/gi },
];

const SENSITIVE_NAME = /(?:(?:api|access|secret|private|signing|encryption)[_-]?key|secret|token|passw(?:or)?d|credentials?)$/i;
const PLACEHOLDER = /^(?:<.*|\$.*|x+|\*+|\.+)$|your[-_]|example|placeholder|change[-_]?me|replace[-_]?me|dummy|redacted/i;

/** Heuristic for "a literal credential is assigned to a credential-like name". */
export function isHardcodedCredential(name: string, value: string): boolean {
  if (!SENSITIVE_NAME.test(name) || value.length < 8 || /\s/.test(value) || PLACEHOLDER.test(value)) return false;
  return /\d/.test(value) || value.length >= 20;
}
