import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { auditPage, parseSnapshotNode } from '../../src/a11y/browserAudit.ts';
import { connectServer } from '../../src/mcp/client.ts';
import { auditReportSchema, READ_ONLY } from '../../src/mcp/contracts.ts';
import { parseAllowedOrigins } from '../../src/security/allowedOrigins.ts';
import { serve, tempProject, WEB_FIXTURES } from '../helpers.ts';

const html = (body: string) => `<!doctype html><title>t</title>${body}`;
const servePages = (pages: Record<string, string>) =>
  serve((request, response) => {
    const body = pages[request.url ?? ''];
    response.writeHead(body === undefined ? 404 : 200, { 'content-type': 'text/html' }).end(body);
  });
/** A server that must never be contacted. */
async function forbiddenServer(): Promise<{ origin: string; hits: () => number }> {
  let hits = 0;
  const origin = await serve((_request, response) => {
    hits += 1;
    response.end(html('<h1>outside</h1>'));
  });
  return { origin, hits: () => hits };
}

describe('origin allowlist', () => {
  it('accepts exact loopback origins only', () => {
    expect([...parseAllowedOrigins('http://127.0.0.1:5173, http://localhost:3000')]).toHaveLength(2);
    for (const bad of ['http://example.com', 'http://127.0.0.1:1/path', 'file:///etc', '*', 'http://127.0.0.1.evil.test', 'http://0.0.0.0:80']) {
      expect(() => parseAllowedOrigins(bad)).toThrow('loopback');
    }
  });

  it('rejects unlisted origins, credentials and other schemes before a browser starts', async () => {
    const launch = vi.spyOn(chromium, 'launch');
    onTestFinished(() => launch.mockRestore());
    const allowed = parseAllowedOrigins('http://127.0.0.1:5173');
    for (const url of ['http://example.com/', 'http://127.0.0.1:5174/', 'http://localhost:5173/', 'http://u:p@127.0.0.1:5173/', 'file:///etc/passwd']) {
      await expect(auditPage(url, allowed)).rejects.toThrow(expect.objectContaining({ name: 'ToolFailure' }));
    }
    expect(launch).not.toHaveBeenCalled();
  });

  it('blocks redirects, subresources, fetches and WebSockets to other origins', async () => {
    const outside = await forbiddenServer();
    const origin = await serve((request, response) => {
      if (request.url === '/redirect') return void response.writeHead(302, { location: outside.origin }).end();
      if (request.url === '/hop') return void response.writeHead(302, { location: '/redirect' }).end();
      response.writeHead(200, { 'content-type': 'text/html' }).end(
        html(`<h1>x</h1><img src="${outside.origin}/i.png"><iframe src="${outside.origin}/f"></iframe>
          <script>fetch('${outside.origin}/x').catch(() => {}); new WebSocket('${outside.origin.replace('http', 'ws')}');</script>`),
      );
    });
    const allowed = new Set([origin]);
    await expect(auditPage(`${origin}/redirect`, allowed)).rejects.toThrow('outside the allowlist');
    await expect(auditPage(`${origin}/hop`, allowed)).rejects.toThrow('outside the allowlist');
    const report = await auditPage(`${origin}/`, allowed);
    expect(report.blockedRequests).toBeGreaterThanOrEqual(3);
    expect(outside.hits()).toBe(0);
  });
});

describe('audit_wcag_route', () => {
  it('parses accessibility-tree nodes', () => {
    expect(parseSnapshotNode('- heading "A" [level=2]')).toEqual({ role: 'heading', name: 'A', level: 2 });
    expect(parseSnapshotNode(`- 'button "Save: \\"a\\""'`)).toMatchObject({ role: 'button', name: 'Save: \\"a\\"' });
    expect(parseSnapshotNode('- button:\n  - img')).toMatchObject({ role: 'button', name: '' });
    expect(parseSnapshotNode('')).toBeNull();
  });

  it('finds the seeded defects over MCP and none on the corrected page', async () => {
    const [faulty, corrected] = await Promise.all(['faulty', 'corrected'].map((name) => readFile(path.join(WEB_FIXTURES, `${name}.html`), 'utf8')));
    const origin = await servePages({ '/faulty': faulty!, '/corrected': corrected! });
    const client = await connectServer({ root: await tempProject(), allowedOrigins: [origin] });
    onTestFinished(() => client.close());
    const tool = (await client.listTools()).tools.find((t) => t.name === 'audit_wcag_route');
    expect(tool?.annotations).toMatchObject(READ_ONLY);

    const audit = async (route: string) =>
      auditReportSchema.parse((await client.callTool({ name: 'audit_wcag_route', arguments: { url: origin + route } })).structuredContent);
    const report = await audit('/faulty');
    expect(report.violations.map((v) => [v.rule, v.selector, v.role])).toEqual([
      ['heading-order', '#add-heading', 'heading'],
      ['control-label', '#task-title', 'textbox'],
      ['control-label', '#priority', 'combobox'],
      ['button-name', '#save-task', 'button'],
    ]);
    expect(await audit('/faulty')).toEqual(report);
    expect(await audit('/corrected')).toMatchObject({ violationCount: 0, inspectedElements: 5 });

    const missing = await client.callTool({ name: 'audit_wcag_route', arguments: { url: `${origin}/none` } });
    expect(missing).toMatchObject({ isError: true, content: [{ text: expect.stringContaining('HTTP 404') }] });
    const outside = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'http://example.com/' } });
    expect(outside.isError).toBe(true);
  });

  it('waits for a client-rendered page', async () => {
    const script = "onload = async () => { await fetch('/data'); document.body.innerHTML = '<h1>x</h1><button id=late></button>'; }";
    const origin = await servePages({ '/': html(`<script>${script}</script>`), '/data': 'ok' });
    expect((await auditPage(`${origin}/`, new Set([origin]))).violations).toMatchObject([{ rule: 'button-name', elementId: 'late' }]);
  });

  it('skips hidden elements and reports no id when the id is duplicated', async () => {
    const origin = await servePages({ '/': html('<h1>x</h1><button hidden></button><button id="a"></button><button id="a"></button>') });
    const report = await auditPage(`${origin}/`, new Set([origin]));
    expect(report.violations.map((v) => v.elementId)).toEqual([null, null]);
    expect(new Set(report.violations.map((v) => v.selector)).size).toBe(2);
  });

  it('times out on stalled responses and blocked pages, and always closes the browser', async () => {
    const launch = vi.spyOn(chromium, 'launch');
    onTestFinished(() => launch.mockRestore());
    const origin = await serve((request, response) => {
      if (request.url === '/stall') return;
      response.writeHead(200, { 'content-type': 'text/html' }).end(html('<h1>x</h1><script>onload = () => setTimeout(() => { for (;;); })</script>'));
    });
    const allowed = new Set([origin]);
    await expect(auditPage(`${origin}/stall`, allowed, { navigationMs: 500, totalMs: 10_000 })).rejects.toThrow('timed out');
    await expect(auditPage(`${origin}/busy`, allowed, { navigationMs: 60_000, totalMs: 4_000 })).rejects.toThrow('timed out');
    expect(launch).toHaveBeenCalledTimes(2);
    for (const { value } of launch.mock.results) {
      const browser = await value;
      await expect.poll(() => browser.isConnected(), { timeout: 45_000 }).toBe(false);
    }
  }, 120_000);
});
