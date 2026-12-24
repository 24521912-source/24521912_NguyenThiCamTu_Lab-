import { existsSync } from 'node:fs';

import { createApp } from './app.js';
import { loadServerConfig } from './config/env.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const config = loadServerConfig();
const app = createApp({ clientOrigin: config.CLIENT_ORIGIN });

const server = app.listen(config.PORT, '127.0.0.1', (error?: Error) => {
  if (error) throw error;
  console.log(`API listening on http://127.0.0.1:${config.PORT}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
