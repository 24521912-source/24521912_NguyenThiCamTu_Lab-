import { createApp } from './app.js';

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3005);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Invalid server port.');
  process.exit(1);
}

const app = createApp();

const server = app.listen(port, host, () => {
  console.log(`Chat API is running at http://${host}:${port}`);
});

server.on('error', (error) => {
  console.error(`Server startup failed: ${error.code || 'UNKNOWN_ERROR'}`);
  process.exit(1);
});

function shutdown(signal) {
  console.log(`Received ${signal}. Shutting down the server.`);

  server.close((error) => {
    if (error) {
      console.error('Server shutdown failed.');
      process.exitCode = 1;
      return;
    }

    console.log('Server closed successfully.');
  });
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));