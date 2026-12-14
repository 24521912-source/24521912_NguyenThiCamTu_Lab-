import { existsSync } from 'node:fs';

import { createApp } from './app.js';
import { loadServerConfig } from './config/env.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const config = loadServerConfig();

createApp().listen(config.PORT, '127.0.0.1', () => {
  console.log(`API listening on http://127.0.0.1:${config.PORT}`);
});
