import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createMessageWatcher, INSERT_ONLY_PIPELINE } from '../src/changeStream.js';

const silentLogger = { warn: () => {}, error: () => {} };

class FakeStream extends EventEmitter {
    closed = false;

    async close() {
        this.closed = true;
        this.emit('close');
    }
}

function setup({ broadcast = async () => {}, onFatalError } = {}) {
    const streams = [];
    const watcher = createMessageWatcher({
        broadcast,
        onFatalError,
        logger: silentLogger,
        openStream: () => {
            const stream = new FakeStream();
            streams.push(stream);
            return stream;
        }
    });

    return { watcher, streams };
}

test('filters the change stream to insert events', () => {
    assert.deepEqual(INSERT_ONLY_PIPELINE, [{ $match: { operationType: 'insert' } }]);
});

test('opens only one stream when start is called repeatedly', async () => {
    const { watcher, streams } = setup();

    const first = watcher.start();
    const second = watcher.start();
    streams[0].emit('resumeTokenChanged');
    await Promise.all([first, second]);

    assert.equal(first, second);
    assert.equal(streams.length, 1);
});

test('start resolves only after the stream cursor is initialized', async () => {
    const { watcher, streams } = setup();
    let ready = false;

    const readyPromise = watcher.start().then(() => {
        ready = true;
    });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(ready, false);

    streams[0].emit('resumeTokenChanged');
    await readyPromise;
    assert.equal(ready, true);
});

test('broadcasts change.fullDocument exactly once per insert event', async () => {
    const broadcasted = [];
    const { watcher } = setup({ broadcast: async (doc) => broadcasted.push(doc) });
    const doc = { _id: 'id-1', roomId: 'general' };

    await watcher.handleChange({ operationType: 'insert', fullDocument: doc });

    assert.deepEqual(broadcasted, [doc]);
});

test('skips events without fullDocument', async () => {
    const broadcasted = [];
    const { watcher } = setup({ broadcast: async (doc) => broadcasted.push(doc) });

    await watcher.handleChange({ operationType: 'insert' });

    assert.equal(broadcasted.length, 0);
});

test('handles broadcast rejections without throwing', async () => {
    const { watcher } = setup({
        broadcast: async () => {
            throw new Error('Pusher unavailable');
        }
    });

    await assert.doesNotReject(watcher.handleChange({ fullDocument: { _id: 'id-1' } }));
});

test('rejects start when the stream fails before it is ready', async () => {
    const errors = [];
    const { watcher, streams } = setup({ onFatalError: (error) => errors.push(error) });

    const readyPromise = watcher.start();
    streams[0].emit('error', new Error('not a replica set'));

    await assert.rejects(readyPromise, /not a replica set/);
    assert.equal(errors.length, 1);
});

test('reports stream errors after startup through onFatalError', async () => {
    const errors = [];
    const { watcher, streams } = setup({ onFatalError: (error) => errors.push(error) });

    const readyPromise = watcher.start();
    streams[0].emit('resumeTokenChanged');
    await readyPromise;
    streams[0].emit('error', new Error('non-resumable'));

    assert.equal(errors.length, 1);
});

test('close releases the stream and is safe to call twice', async () => {
    const { watcher, streams } = setup();

    watcher.start();
    await watcher.close();
    await watcher.close();

    assert.equal(streams[0].closed, true);
    assert.equal(streams[0].listenerCount('change'), 0);
    assert.equal(streams[0].listenerCount('error'), 0);
});
