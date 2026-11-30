import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { createAuthMiddleware, FALLBACK_SENDER_NAME } from '../src/middleware/auth.js';

function createTestApp(auth) {
    const app = express();

    app.get('/protected', createAuthMiddleware(auth), (req, res) => {
        res.json(req.user);
    });

    app.use((error, req, res, next) => {
        res.status(500).json({ error: 'Internal server error.' });
    });

    return app;
}

function fakeAuth(result) {
    const calls = [];

    return {
        calls,
        verifyIdToken: async (token) => {
            calls.push(token);

            if (result instanceof Error) {
                throw result;
            }

            return result;
        }
    };
}

function firebaseError(code) {
    return Object.assign(new Error(code), { code });
}

test('rejects a missing Authorization header with 401', async () => {
    const auth = fakeAuth({ uid: 'u1' });
    const response = await request(createTestApp(auth)).get('/protected');

    assert.equal(response.status, 401);
    assert.equal(auth.calls.length, 0);
});

test('rejects malformed Authorization headers with 401', async () => {
    const auth = fakeAuth({ uid: 'u1' });

    for (const header of ['token', 'Bearer', 'Bearer ', 'Basic abc', 'Bearer a b']) {
        const response = await request(createTestApp(auth))
            .get('/protected')
            .set('Authorization', header);

        assert.equal(response.status, 401, `header "${header}"`);
    }

    assert.equal(auth.calls.length, 0);
});

test('rejects invalid or expired tokens with 401', async () => {
    for (const code of ['auth/argument-error', 'auth/id-token-expired', 'auth/invalid-id-token']) {
        const response = await request(createTestApp(fakeAuth(firebaseError(code))))
            .get('/protected')
            .set('Authorization', 'Bearer some.token.value');

        assert.equal(response.status, 401, code);
        assert.equal(JSON.stringify(response.body).includes('some.token.value'), false);
    }
});

test('forwards unexpected verification failures as 500', async () => {
    const response = await request(createTestApp(fakeAuth(firebaseError('app/network-error'))))
        .get('/protected')
        .set('Authorization', 'Bearer some.token.value');

    assert.equal(response.status, 500);
});

test('attaches only the verified uid and name', async () => {
    const auth = fakeAuth({ uid: 'u1', name: 'Alice', email: 'alice@example.com', role: 'admin' });
    const response = await request(createTestApp(auth))
        .get('/protected')
        .set('Authorization', 'Bearer header.payload.signature');

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { uid: 'u1', name: 'Alice' });
    assert.deepEqual(auth.calls, ['header.payload.signature']);
});

test('uses a server-controlled fallback name when the token has no name', async () => {
    const response = await request(createTestApp(fakeAuth({ uid: 'u2' })))
        .get('/protected')
        .set('Authorization', 'Bearer header.payload.signature');

    assert.deepEqual(response.body, { uid: 'u2', name: FALLBACK_SENDER_NAME });
});
