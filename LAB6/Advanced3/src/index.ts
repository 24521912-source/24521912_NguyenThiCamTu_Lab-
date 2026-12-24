import { createApp } from './http/app.ts';
import { createServer } from './mcp/server.ts';

const port = Number(process.env.PORT ?? 8787);
createApp(createServer).listen(port, '127.0.0.1', () => console.error(`MCP server ready on http://127.0.0.1:${port}/mcp`));
