export interface FailedRequest {
  method: string;
  url: string;
  status: string;
}

export interface TraceMetrics {
  lcpMs: number | null;
  inpMs: number | null;
  cls: number | null;
}

/** Page id of the selected page in a chrome-devtools-mcp page list ("2: Title (url) [selected]"). */
export function parseSelectedPageId(text: string): number | null {
  const match = /^(\d+): .*\[selected\]\s*$/m.exec(text);
  return match?.[1] ? Number(match[1]) : null;
}

export function parseConsoleErrors(text: string): string[] {
  return [...text.matchAll(/^msgid=\d+ \[error\] (.+)$/gm)].map((m) => (m[1] ?? '').trim());
}

/** Requests with an HTTP status >= 400 or a non-numeric failure such as net::ERR_FAILED (typical for CORS). */
export function parseFailedRequests(text: string): FailedRequest[] {
  const failed: FailedRequest[] = [];
  for (const m of text.matchAll(/^reqid=\d+ (\S+) (\S+) \[([^\]]+)\]/gm)) {
    const [, method = '', url = '', status = ''] = m;
    if (!/^\d+$/.test(status) || Number(status) >= 400) failed.push({ method, url, status });
  }
  return failed;
}

function toMs(value: string | undefined, unit: string | undefined): number | null {
  if (value === undefined) return null;
  return unit === 's' ? Number(value) * 1000 : Number(value);
}

/** Reads only metrics the trace summary actually reports; anything absent stays null. */
export function parseTraceMetrics(text: string): TraceMetrics {
  const lab = /Metrics \(lab \/ observed\):([\s\S]*?)(?:\nMetrics \(field|\n#|$)/.exec(text)?.[1] ?? '';
  const lcp = /- LCP: ([\d.]+) (ms|s)\b/.exec(lab);
  const inp = /- INP: ([\d.]+) (ms|s)\b/.exec(lab);
  const cls = /- CLS: ([\d.]+)/.exec(lab);
  return { lcpMs: toMs(lcp?.[1], lcp?.[2]), inpMs: toMs(inp?.[1], inp?.[2]), cls: cls?.[1] ? Number(cls[1]) : null };
}

export function unavailableMetrics(metrics: TraceMetrics): string[] {
  return Object.entries({ LCP: metrics.lcpMs, INP: metrics.inpMs, CLS: metrics.cls })
    .filter(([, value]) => value === null)
    .map(([name]) => name);
}
