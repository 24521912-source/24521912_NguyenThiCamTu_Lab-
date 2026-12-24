import { createApp } from './app.ts';
import { loadConfig } from './config.ts';

const config = loadConfig(process.env);

const server = createApp(config).listen(config.port, config.host, (error) => {
  if (error) throw error;
  console.log(`Listening on ${config.host}:${config.port}, public origin ${config.publicOrigin}`);
});
// A slow or endless upload must not hold one of the few upload slots for long.
server.requestTimeout = 60_000;
