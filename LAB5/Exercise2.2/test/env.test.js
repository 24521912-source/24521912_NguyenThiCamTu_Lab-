import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadEnv } from '../src/config/env.js';

const validEnv = {
    PORT: '3002',
    MONGODB_URI: 'mongodb://localhost:27018/chat',
    PUSHER_APP_ID: 'test-app',
    PUSHER_KEY: 'test-key',
    PUSHER_SECRET: 'test-secret',
    PUSHER_CLUSTER: 'ap1',
    FIREBASE_PROJECT_ID: 'test-project'
};

test('loads valid environment configuration', () => {
    const config = loadEnv(validEnv);

    assert.equal(config.port, 3002);
    assert.equal(config.mongodbUri, validEnv.MONGODB_URI);
    assert.equal(config.firebase.projectId, 'test-project');
    assert.equal(config.pusher.cluster, 'ap1');
});

test('rejects missing required environment variables', () => {
    assert.throws(
        () => loadEnv({ ...validEnv, MONGODB_URI: '' }),
        /MONGODB_URI/
    );
});

test('rejects invalid port numbers', () => {
    assert.throws(
        () => loadEnv({ ...validEnv, PORT: 'invalid' }),
        /PORT/
    );
});

test('uses the default port when PORT is missing', () => {
    const config = loadEnv({
        ...validEnv,
        PORT: undefined
    });

    assert.equal(config.port, 3002);
});