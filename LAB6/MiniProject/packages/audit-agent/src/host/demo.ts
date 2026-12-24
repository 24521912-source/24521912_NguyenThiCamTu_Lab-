import { copyFile, mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';

const FAULTY_PAGE = path.join(import.meta.dirname, '../../../mcp-audit-server/tests/fixtures/web/faulty.html');

export interface DemoSite {
  root: string;
  url: string;
  source: string;
  close: () => Promise<void>;
}

/** Serves a disposable copy of the faulty fixture, so a demo never edits a tracked file. */
export async function startDemoSite(): Promise<DemoSite> {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), 's3t-demo-')));
  const source = 'index.html';
  await copyFile(FAULTY_PAGE, path.join(root, source));
  const server = http.createServer((_request, response) => {
    readFile(path.join(root, source)).then(
      (page) => response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(page),
      () => response.writeHead(500).end(),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    root,
    source,
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
    close: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await rm(root, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}
