import { createApp } from './app.ts';
import { loadConfig } from './config/env.ts';
import { closeOnSignal } from './lifecycle/shutdown.ts';

const config = loadConfig();

const server = createApp().listen(config.PORT, '127.0.0.1', (error?: Error) => {
  if (error) throw error;
  console.log(`Listening on http://127.0.0.1:${config.PORT}`);
});

closeOnSignal(server, []);
