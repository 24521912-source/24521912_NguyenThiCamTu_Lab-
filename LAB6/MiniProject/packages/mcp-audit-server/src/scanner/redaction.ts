/** Evidence states where and how long a value is. No character of the value is ever included. */
export function redact(label: string, value: string): string {
  return `${label.slice(0, 60)}: [REDACTED ${value.length} chars]`;
}
