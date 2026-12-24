import { createApp } from './app.ts';
import { loadConfig } from './config.ts';

const config = loadConfig(process.env);

createApp(config).listen(config.port, config.host, (error) => {
  if (error) throw error;
  console.log(`Listening on ${config.host}:${config.port}, public origin ${config.publicOrigin}`);
});
