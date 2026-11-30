import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createShutdown } from '../src/lifecycle.js';

const silentLogger = { info: () => {} };

function setup() {
    const order = [];

    const server = {
        listening: true,
        close: (callback) => {
            order.push('server');
            server.listening = false;
            callback();
        }
    };

    const shutdown = createShutdown({
        server,
        watcher: { close: async () => order.push('watcher') },
        disconnect: async () => order.push('database'),
        logger: silentLogger
    });

    return { order, shutdown };
}

test('closes HTTP server, watcher and database in order', async () => {
    const { order, shutdown } = setup();

    await shutdown('test');

    assert.deepEqual(order, ['server', 'watcher', 'database']);
});

test('repeated shutdown calls release resources only once', async () => {
    const { order, shutdown } = setup();

    const first = shutdown('SIGINT');
    const second = shutdown('SIGTERM');
    await Promise.all([first, second]);

    assert.equal(first, second);
    assert.deepEqual(order, ['server', 'watcher', 'database']);
});
