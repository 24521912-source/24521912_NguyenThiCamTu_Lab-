import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
    connectDatabase,
    disconnectDatabase,
    supportsChangeStreams
} from '../src/config/database.js';

function createFakeMongoose(hello) {
    const calls = [];

    return {
        calls,
        connection: {
            db: {
                admin: () => ({
                    command: async (command) => {
                        calls.push(['command', command]);
                        return hello;
                    }
                })
            }
        },
        connect: async (uri, options) => {
            calls.push(['connect', uri, options]);
        },
        disconnect: async () => {
            calls.push(['disconnect']);
        }
    };
}

test('accepts replica set members', () => {
    assert.equal(supportsChangeStreams({ setName: 'rs0' }), true);
});

test('accepts sharded cluster routers', () => {
    assert.equal(supportsChangeStreams({ msg: 'isdbgrid' }), true);
});

test('rejects standalone deployments', () => {
    assert.equal(supportsChangeStreams({ isWritablePrimary: true }), false);
    assert.equal(supportsChangeStreams(undefined), false);
});

test('connectDatabase returns the connection for a replica set', async () => {
    const fake = createFakeMongoose({ setName: 'rs0' });

    const connection = await connectDatabase('mongodb://example/test', {
        mongooseInstance: fake,
        serverSelectionTimeoutMS: 1000
    });

    assert.equal(connection, fake.connection);
    assert.deepEqual(fake.calls, [
        ['connect', 'mongodb://example/test', { serverSelectionTimeoutMS: 1000 }],
        ['command', { hello: 1 }]
    ]);
});

test('connectDatabase disconnects and rejects a standalone deployment', async () => {
    const fake = createFakeMongoose({ isWritablePrimary: true });

    await assert.rejects(
        connectDatabase('mongodb://example/test', { mongooseInstance: fake }),
        /replica set or sharded cluster/
    );

    assert.deepEqual(fake.calls.at(-1), ['disconnect']);
});

test(
    'real MongoDB deployment supports change streams',
    { skip: !process.env.MONGODB_TEST_URI && 'MONGODB_TEST_URI is not set' },
    async () => {
        const connection = await connectDatabase(process.env.MONGODB_TEST_URI);

        try {
            const stream = connection.db.watch([], { maxAwaitTimeMS: 100 });
            await stream.tryNext();
            await stream.close();
        } finally {
            await disconnectDatabase();
        }

        assert.equal(mongoose.connection.readyState, 0);
    }
);
