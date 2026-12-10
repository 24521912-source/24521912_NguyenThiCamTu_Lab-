import { createApp } from './app.js';

import {
  connectDatabase,
  closeDatabase,
} from './config/database.js';

import {
  initializeFirebaseAdmin,
} from './config/firebaseAdmin.js';

import { Message } from './models/Message.js';

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3005);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Invalid server port.');
  process.exit(1);
}

async function startServer() {
  initializeFirebaseAdmin();

  console.log('Firebase Admin initialized.');

  await connectDatabase();
  await Message.init();

  const app = createApp();

  const server = app.listen(port, host, () => {
    console.log(
      `Chat API is running at http://${host}:${port}`,
    );
  });

  let shuttingDown = false;

  server.on('error', async (error) => {
    console.error(
      `Server startup failed: ${error.code || 'UNKNOWN_ERROR'}`,
    );

    try {
      await closeDatabase();
    } catch {
      console.error('Database cleanup failed.');
    }

    process.exitCode = 1;
  });

  function shutdown(signal) {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;

    console.log(
      `Received ${signal}. Shutting down the server.`,
    );

    server.close(async (error) => {
      if (error) {
        console.error('Server shutdown failed.');
        process.exitCode = 1;
      }

      try {
        await closeDatabase();

        console.log('Server closed successfully.');
      } catch {
        console.error('Database cleanup failed.');
        process.exitCode = 1;
      }
    });
  }

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

try {
  await startServer();
} catch {
  console.error(
    'Application startup failed. Check Firebase and database configuration.',
  );

  try {
    await closeDatabase();
  } catch {
    console.error('Database cleanup failed.');
  }

  process.exitCode = 1;
}