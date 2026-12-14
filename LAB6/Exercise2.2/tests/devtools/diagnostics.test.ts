import { describe, expect, it } from 'vitest';
import {
  parseConsoleErrors,
  parseFailedRequests,
  parseSelectedPageId,
  parseTraceMetrics,
  unavailableMetrics,
} from '../../src/audit/diagnostics.ts';

// Excerpts in the shape returned by chrome-devtools-mcp 1.16.0 for the seeded fixture.
const PAGES = '## Pages\n1: about:blank\n2: QA Fixture Feed (http://127.0.0.1:4173/) [selected]\n';
const CONSOLE = `## Console messages
msgid=1 [error] Seeded fixture error: feed widget failed to load (1 args)
msgid=2 [error] Access to fetch at 'http://other.test/' from origin 'http://127.0.0.1:4173' has been blocked by CORS policy (0 args)
msgid=3 [log] fine (1 args)`;
const NETWORK = `## Network requests
reqid=1 GET http://127.0.0.1:4173/ [200]
reqid=4 GET http://127.0.0.1:4173/api/missing-feed [404]
reqid=6 GET http://other.test/ [net::ERR_FAILED]`;
const TRACE = `## insight set id: NAVIGATION_0
Metrics (lab / observed):
  - LCP: 107 ms, event: (eventKey: r-2035, ts: 1), nodeId: 9
  - LCP breakdown:
    - TTFB: 5 ms
  - CLS: 0.00
Metrics (field / real users): n/a – no data for this page in CrUX
  - INP: 999 ms`;

describe('DevTools MCP output parsing', () => {
  it('finds the selected page id', () => {
    expect(parseSelectedPageId(PAGES)).toBe(2);
    expect(parseSelectedPageId('## Pages\n1: about:blank\n')).toBeNull();
  });

  it('extracts console errors only', () => {
    expect(parseConsoleErrors(CONSOLE)).toHaveLength(2);
    expect(parseConsoleErrors(CONSOLE)[0]).toMatch(/^Seeded fixture error/);
  });

  it('extracts HTTP and network-level failures', () => {
    expect(parseFailedRequests(NETWORK)).toEqual([
      { method: 'GET', url: 'http://127.0.0.1:4173/api/missing-feed', status: '404' },
      { method: 'GET', url: 'http://other.test/', status: 'net::ERR_FAILED' },
    ]);
  });

  it('reads only observed lab metrics and never invents INP', () => {
    const metrics = parseTraceMetrics(TRACE);
    expect(metrics).toEqual({ lcpMs: 107, inpMs: null, cls: 0 });
    expect(unavailableMetrics(metrics)).toEqual(['INP']);
    expect(unavailableMetrics(parseTraceMetrics('no trace'))).toEqual(['LCP', 'INP', 'CLS']);
    expect(parseTraceMetrics('Metrics (lab / observed):\n  - LCP: 1.2 s\n').lcpMs).toBe(1200);
  });
});
