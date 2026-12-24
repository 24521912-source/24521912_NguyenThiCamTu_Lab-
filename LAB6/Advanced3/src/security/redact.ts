const REDACTED = '[REDACTED]';

const TOKENS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
  /\bAIza[0-9A-Za-z_-]{35}/g,
  /\bgithub_pat_[0-9A-Za-z_]{20,}/g,
  /\bgh[pousr]_[0-9A-Za-z]{20,}/g,
  /\b[sr]k[-_][0-9A-Za-z_-]{16,}/g,
  /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]*/g,
  /\bBearer\s+[\w.~+/=-]{10,}/gi,
];
/** Password part of a URL such as `mongodb://user:password@host`. */
const URL_PASSWORD = /(\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]*:)[^\s/@]{3,}(?=@)/gi;
/** Values shorter than the marker are skipped, so redaction never makes a text longer than its limit. */
const ASSIGNMENT = /((?:key|secret|token|passw(?:or)?d|credentials?)["']?\s*[:=]\s*["']?)[^\s"',;&]{10,}/gi;

// C0/C1 controls except tab and newline, zero-width characters and bidirectional overrides.
// eslint-disable-next-line no-control-regex
const INVISIBLE = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g;

/**
 * Removes invisible characters and secret-like values.
 * ponytail: pattern-based, so an unusual secret format can pass. The evidence job has no secrets to begin with.
 */
export function redact(text: string): string {
  let result = text.replace(INVISIBLE, '');
  for (const pattern of TOKENS) result = result.replace(pattern, REDACTED);
  return result.replace(URL_PASSWORD, '$1***').replace(ASSIGNMENT, `$1${REDACTED}`);
}

/** Redacts first and shortens second, so a cut can never hide the shape of a secret. */
export function boundedText(text: string, max: number): string {
  const clean = redact(text);
  return clean.length <= max ? clean : `${clean.slice(0, max - 1)}…`;
}
