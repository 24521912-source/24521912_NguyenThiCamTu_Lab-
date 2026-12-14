import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { request } from 'node:http';
import { startFixtureServer, type FixtureServer } from '../src/fixture/server.ts';
import { PRISTINE_FIXTURE_DIR } from '../src/fixture/workspace.ts';

let server: FixtureServer;
beforeAll(async () => {
  server = await startFixtureServer(PRISTINE_FIXTURE_DIR);
});
afterAll(() => server.close());

function rawGet(path: string, method = 'GET'): Promise<number> {
  return new Promise((ok, fail) => {
    const url = new URL(server.origin);
    request({ host: url.hostname, port: url.port, path, method }, (res) => {
      res.resume();
      ok(res.statusCode ?? 0);
    })
      .on('error', fail)
      .end();
  });
}

describe('fixture server', () => {
  it('binds to the loopback origin only', () => {
    expect(server.origin).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
  });

  it('serves the page with the seeded unlabeled icon button', async () => {
    const html = await (await fetch(`${server.origin}/`)).text();
    expect(html).toContain('SEEDED TEST FIXTURE');
    expect(html).toMatch(/<button type="button" id="like-button" class="icon-button"><svg aria-hidden="true"/);
    expect(html).not.toMatch(/id="like-button"[^>]*aria-label/);
  });

  it('rejects path traversal, unknown types and non-GET methods', async () => {
    expect(await rawGet('/../../package.json')).toBe(404);
    expect(await rawGet('/%2e%2e/%2e%2e/package.json')).toBe(404);
    expect(await rawGet('/api/missing-feed')).toBe(404);
    expect(await rawGet('/index.html', 'POST')).toBe(405);
  });
});
