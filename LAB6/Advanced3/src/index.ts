import { loadConfig } from './config.ts';
import { createApp } from './http/app.ts';
import { createServer } from './mcp/server.ts';

try {
  const config = loadConfig(process.env);
  createApp(config, createServer).listen(config.PORT, config.HOST, () => console.error(`MCP server ready on ${config.HOST}:${config.PORT}`));
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
