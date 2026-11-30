
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import { connectDatabase } from '../src/config/database.js';

after(async () => {
    await mongoose.disconnect();
});

test('rejects an empty MongoDB connection string', async () => {
    await assert.rejects(
        () => connectDatabase(''),
        {
            message: 'MONGODB_URI is required.'
        }
    );
});

test('rejects a whitespace-only connection string', async () => {
    await assert.rejects(
        () => connectDatabase('   '),
        {
            message: 'MONGODB_URI is required.'
        }
    );
});

test('rejects an invalid MongoDB connection string', async () => {
    await assert.rejects(
        () => connectDatabase('invalid-mongodb-uri')
    );
});

test('connects to the isolated MongoDB test database', async () => {
    const testUri = process.env.TEST_MONGODB_URI;

    assert.ok(
        testUri,
        'TEST_MONGODB_URI must be configured.'
    );

    const connection = await connectDatabase(testUri);

    assert.equal(connection.readyState, 1);
    assert.equal(connection.name, 'reels_ex12_test');

    const result = await connection.db.command({
        ping: 1
    });

    assert.equal(result.ok, 1);
});
