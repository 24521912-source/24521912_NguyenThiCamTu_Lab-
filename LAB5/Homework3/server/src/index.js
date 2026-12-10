import { createApp } from './app.js';

import {
  connectDatabase,
  closeDatabase,
} from './config/database.js';

import {
  initializeFirebaseAdmin,
} from './config/firebaseAdmin.js';

import { getPusher } from './config/pusher.js';

import { Message } from './models/Message.js';

import {
  createMessageStream,
} from './services/messageStream.js';

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3005);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Invalid server port.');
  process.exit(1);
}

let watcher;

async function cleanup() {
  try {
    await watcher?.stop();
  } finally {
    await closeDatabase();
  }
}

async function startServer() {
  initializeFirebaseAdmin();

  console.log('Firebase Admin initialized.');

  const pusher = getPusher();

  console.log('Pusher initialized.');

  const connection = await connectDatabase();

  await Message.init();

  async function getOperationTime() {
    const result = await connection.db.command({
      hello: 1,
    });

    const operationTime =
      result.operationTime ||
      result.$clusterTime?.clusterTime;

    if (!operationTime) {
      throw new Error('MongoDB operation time unavailable.');
    }

    return operationTime;
  }

  watcher = createMessageStream({
    watch: (pipeline, options) =>
      Message.watch(pipeline, options),

    publish: async (channel, event, data) => {
      const response = await pusher.trigger(
        channel,
        event,
        data,
      );

      if (response.status >= 300) {
        throw new Error('Pusher rejected the event.');
      }
    },

    getOperationTime,
  });

  watcher.start(await getOperationTime());

  const app = createApp();

  const server = app.listen(port, host, () => {
    console.log(
      `Chat API is running at http://${host}:${port}`,
    );
  });

  let shuttingDown = false;

  async function shutdown(signal) {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;

    console.log(`Received ${signal}. Shutting down.`);

    try {
      if (server.listening) {
        await new Promise((resolve, reject) => {
          server.close((error) => {
            if (error) {
              reject(error);
            } else {
              resolve();
            }
          });
        });
      }
    } catch {
      console.error('HTTP server shutdown failed.');
      process.exitCode = 1;
    } finally {
      try {
        await cleanup();
        console.log('Server closed successfully.');
      } catch {
        console.error('Resource cleanup failed.');
        process.exitCode = 1;
      }
    }
  }

  server.on('error', (error) => {
    console.error(
      `Server startup failed: ${error.code || 'UNKNOWN_ERROR'}`,
    );

    process.exitCode = 1;
    void shutdown('SERVER_ERROR');
  });

  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });

  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

try {
  await startServer();
} catch {
  console.error(
    'Application startup failed. Check Firebase, MongoDB and Pusher configuration.',
  );

  try {
    await cleanup();
  } catch {
    console.error('Resource cleanup failed.');
  }

  process.exitCode = 1;
}