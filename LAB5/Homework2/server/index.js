import { createApp } from './app.js';

const HOST = '127.0.0.1';
const PORT = 3012;

const app = createApp();

const server = app.listen(PORT, HOST, () => {
  console.log(
    `Evidence API running at http://${HOST}:${PORT}`,
  );
});

server.on('error', (error) => {
  console.error(
    'Failed to start the evidence API:',
    error.message,
  );

  process.exitCode = 1;
});