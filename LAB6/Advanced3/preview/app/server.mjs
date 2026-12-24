import { readFileSync } from 'node:fs';
import http from 'node:http';

const TYPES = { 'index.html': 'text/html', 'style.css': 'text/css', 'app.js': 'text/javascript' };
const files = new Map(Object.entries(TYPES).map(([name, type]) => [`/${name}`, { type, body: readFileSync(new URL(name, import.meta.url)) }]));
files.set('/', files.get('/index.html'));

const server = http.createServer((request, response) => {
  const file = files.get(request.url);
  if (!file) return response.writeHead(404).end();
  response.writeHead(200, { 'content-type': `${file.type}; charset=utf-8`, 'cache-control': 'no-store' }).end(file.body);
});
server.listen(4173, process.env.HOST ?? '127.0.0.1');
process.on('SIGTERM', () => process.exit(0));
