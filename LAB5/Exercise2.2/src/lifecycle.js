// Returns an idempotent shutdown function: stop accepting HTTP requests,
// close the change stream, then close the database connection.
export function createShutdown({ server, watcher, disconnect, logger = console }) {
    let shutdownPromise = null;

    return function shutdown(reason = 'shutdown') {
        if (shutdownPromise) {
            return shutdownPromise;
        }

        logger.info(`Shutting down (${reason})...`);

        shutdownPromise = (async () => {
            if (server?.listening) {
                await new Promise((resolve, reject) => {
                    server.close((error) => (error ? reject(error) : resolve()));
                });
            }

            await watcher?.close();
            await disconnect?.();
            logger.info('Shutdown complete.');
        })();

        return shutdownPromise;
    };
}
