import { createApp } from './app.js';
import { createMessageWatcher } from './changeStream.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { loadEnv } from './config/env.js';
import { getFirebaseAuth } from './config/firebase.js';
import { createPusher } from './config/pusher.js';
import { createShutdown } from './lifecycle.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { broadcastMessage } from './services/broadcast.js';

async function main() {
    const config = loadEnv();

    await connectDatabase(config.mongodbUri);
    console.info('MongoDB replica set connected.');

    const pusher = createPusher(config.pusher);
    let shutdown = null;

    const watcher = createMessageWatcher({
        broadcast: (doc) => broadcastMessage(pusher, doc),
        onFatalError: () => {
            process.exitCode = 1;
            shutdown?.('change stream failure');
        }
    });

    await watcher.start();
    console.info('Message change stream is ready.');

    const app = createApp({
        requireAuth: createAuthMiddleware(getFirebaseAuth(config.firebase.projectId))
    });

    const server = app.listen(config.port, () => {
        console.info(`Server listening on http://localhost:${config.port}`);
    });

    shutdown = createShutdown({ server, watcher, disconnect: disconnectDatabase });

    for (const signal of ['SIGINT', 'SIGTERM']) {
        process.once(signal, () => {
            shutdown(signal).catch((error) => {
                console.error('Shutdown failed:', error.message);
                process.exitCode = 1;
            });
        });
    }
}

main().catch(async (error) => {
    console.error('Startup failed:', error.message);
    process.exitCode = 1;
    await disconnectDatabase().catch(() => {});
});
