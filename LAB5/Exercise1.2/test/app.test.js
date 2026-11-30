
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import request from 'supertest';

import app from '../src/app.js';

test('returns HTTP 200 from the health endpoint', async () => {
    const response = await request(app)
        .get('/health');

    assert.equal(response.status, 200);

    assert.deepEqual(response.body, {
        status: 'ok'
    });
});

test('returns HTTP 404 for an unknown route', async () => {
    const response = await request(app)
        .get('/unknown-route');

    assert.equal(response.status, 404);

    assert.deepEqual(response.body, {
        message: 'Route not found.'
    });
});

test('returns HTTP 400 for malformed JSON', async () => {
    const response = await request(app)
        .post('/health')
        .set('Content-Type', 'application/json')
        .send('{"invalid":');

    assert.equal(response.status, 400);

    assert.deepEqual(response.body, {
        message: 'Invalid JSON body.'
    });
});

test('fails to start when MongoDB configuration is missing', () => {
    const result = spawnSync(
        process.execPath,
        ['src/server.js'],
        {
            cwd: new URL('../', import.meta.url),
            env: {
                ...process.env,
                MONGODB_URI: ''
            },
            encoding: 'utf8',
            timeout: 10000
        }
    );

    assert.ifError(result.error);
    assert.equal(result.status, 1);

    assert.match(
        result.stderr,
        /Failed to start server/
    );

    assert.doesNotMatch(
        result.stdout,
        /Server is running/
    );
});
