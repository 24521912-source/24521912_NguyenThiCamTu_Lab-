import { once } from 'node:events';
import { mkdtemp, rm, symlink } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { auditPage } from '../../src/a11y/browserAudit.ts';
import { preparePatch } from '../../src/a11y/patchPreview.ts';
import { serverEnvironment } from '../../src/mcp/client.ts';
import { startOriginGate } from '../../src/security/allowedOrigins.ts';
import { scanEnvSecrets } from '../../src/tools/scanEnvSecrets.ts';
import { serve, tempProject } from '../helpers.ts';

const BUTTON = '<button id="save"></button>';

/** Windows allows file symlinks only with admin rights or Developer Mode. A skipped test is shown in the report. */
const canLinkFiles = await (async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 's3t-link-'));
  try {
    await symlink(path.join(dir, 'target'), path.join(dir, 'link'), 'file');
    return true;
  } catch {
    return false;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
})();

describe('security regressions', () => {
  it.skipIf(!canLinkFiles)('does not scan or patch through a file symlink', async () => {
    const outside = await tempProject({ 'page.html': BUTTON });
    const root = await tempProject({ 'inside.html': BUTTON });
    await symlink(path.join(outside, 'page.html'), path.join(root, 'escape.html'), 'file');
    await symlink(path.join(root, 'inside.html'), path.join(root, 'alias.html'), 'file');
    for (const file of ['escape.html', 'alias.html']) {
      await expect(preparePatch(root, { path: file, rule: 'button-name', elementId: 'save', accessibleName: 'Save' })).rejects.toThrow();
    }
    expect(await scanEnvSecrets(root, '.')).toMatchObject({ scannedFiles: 1, skippedSymlinks: 2 });
  });

  it('does not pass provider credentials to the MCP server', () => {
    vi.stubEnv('GEMINI_API_KEY', 'local-test-value');
    onTestFinished(() => void vi.unstubAllEnvs());
    expect(JSON.stringify(serverEnvironment({ root: '.' }))).not.toContain('local-test-value');
  });

  it('keeps script-driven navigation and beacons inside the allowlist', async () => {
    let hits = 0;
    const outside = await serve((_request, response) => {
      hits += 1;
      response.end();
    });
    const page = `<!doctype html><title>t</title><h1>x</h1><script>navigator.sendBeacon('${outside}/b'); open('${outside}/o'); onload = () => { location = '${outside}/n'; };</script>`;
    const origin = await serve((_request, response) => response.setHeader('content-type', 'text/html').end(page));
    // The audit may finish first or fail because the page left; neither may reach the other server.
    await auditPage(`${origin}/`, new Set([origin])).catch((error: Error) => expect(error.name).toBe('ToolFailure'));
    expect(hits).toBe(0);
  });

  it('refuses raw proxy requests and tunnels to origins outside the allowlist', async () => {
    let hits = 0;
    const outside = await serve((_request, response) => {
      hits += 1;
      response.end();
    });
    const allowed = await serve((_request, response) => response.end('ok'));
    const gate = await startOriginGate(new Set([allowed]));
    onTestFinished(() => gate.close());
    const { host } = new URL(outside);
    const send = async (head: string) => {
      const socket = net.connect(Number(new URL(gate.server).port), '127.0.0.1');
      socket.write(`${head}\r\nHost: ${new URL(allowed).host}\r\nConnection: close\r\n\r\n`);
      const [reply] = (await once(socket, 'data')) as [Buffer];
      socket.destroy();
      return reply.toString().split('\r\n')[0];
    };
    expect(await send(`GET ${outside}/ HTTP/1.1`)).toContain('403');
    expect(await send(`CONNECT ${host} HTTP/1.1`)).toContain('403');
    expect(await send('GET /relative HTTP/1.1')).toContain('403');
    expect(await send(`GET ${allowed}/ HTTP/1.1`)).toContain('200');
    expect({ hits, blocked: gate.blocked() }).toEqual({ hits: 0, blocked: 3 });
  });
});
