import { loadConfig } from './config.ts';
import { createReadClient } from './github/read-client.ts';
import { createApp } from './http/app.ts';
import { createServer } from './mcp/server.ts';

try {
  const config = loadConfig(process.env);
  const github = createReadClient({ repository: config.GITHUB_REPOSITORY, token: config.GITHUB_READ_TOKEN });
  createApp(config, () => createServer(github)).listen(config.PORT, config.HOST, () =>
    console.error(`MCP server ready on ${config.HOST}:${config.PORT}`),
  );
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
