import http from 'node:http';
import type { AddressInfo } from 'node:net';

export type Route = string | { redirect: string };

/** Serves test pages on a free loopback port and records every request. */
export async function servePages(routes: Record<string, Route>) {
  const requests: string[] = [];
  const server = http.createServer((request, response) => {
    requests.push(request.url!);
    const route = routes[request.url!];
    if (route === undefined) response.writeHead(404).end();
    else if (typeof route === 'string') response.writeHead(200, { 'content-type': 'text/html' }).end(route);
    else response.writeHead(302, { location: route.redirect }).end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const close = () => {
    server.closeAllConnections();
    server.close();
  };
  return { origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, requests, close };
}
