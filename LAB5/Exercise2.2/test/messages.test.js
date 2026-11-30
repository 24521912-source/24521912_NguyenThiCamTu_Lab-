import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Message } from '../src/models/message.js';

const silentLogger = { error: () => {} };

function fakeRequireAuth(req, res, next) {
    if (req.get('authorization') !== 'Bearer valid-token') {
        return res.status(401).json({ error: 'Invalid or expired ID token.' });
    }

    req.user = { uid: 'trusted-uid', name: 'Trusted Name' };
    return next();
}

function createTestApp() {
    const saved = [];

    const createMessage = async (fields) => {
        const message = new Message(fields);
        await message.validate();
        saved.push(message);
        return message;
    };

    return {
        saved,
        app: createApp({ requireAuth: fakeRequireAuth, createMessage, logger: silentLogger })
    };
}

test('creates a message for an authenticated user and returns 201', async () => {
    const { app, saved } = createTestApp();

    const response = await request(app)
        .post('/api/messages')
        .set('Authorization', 'Bearer valid-token')
        .send({ roomId: 'general', text: '  Hello  ' });

    assert.equal(response.status, 201);
    assert.equal(saved.length, 1);
    assert.match(response.body._id, /^[0-9a-f]{24}$/);
    assert.equal(response.body.text, 'Hello');
    assert.equal(response.body.senderName, 'Trusted Name');
    assert.equal(saved[0].senderUid, 'trusted-uid');
});

test('ignores client-supplied identity and privileged role', async () => {
    const { app, saved } = createTestApp();

    const response = await request(app)
        .post('/api/messages')
        .set('Authorization', 'Bearer valid-token')
        .send({
            roomId: 'general',
            text: 'Hi',
            senderUid: 'attacker',
            senderName: 'Admin',
            role: 'admin'
        });

    assert.equal(response.status, 201);
    assert.equal(saved[0].senderUid, 'trusted-uid');
    assert.equal(saved[0].senderName, 'Trusted Name');
    assert.equal(saved[0].role, 'member');
});

test('rejects unauthenticated requests without saving', async () => {
    const { app, saved } = createTestApp();

    const response = await request(app)
        .post('/api/messages')
        .send({ roomId: 'general', text: 'Hi' });

    assert.equal(response.status, 401);
    assert.equal(saved.length, 0);
});

test('rejects invalid input with 400 without saving', async () => {
    const { app, saved } = createTestApp();
    const invalidBodies = [
        {},
        { roomId: 'general' },
        { roomId: 'general', text: '   ' },
        { roomId: 'bad room', text: 'Hi' },
        { roomId: 123, text: 'Hi' },
        { roomId: 'general', text: 'a'.repeat(2001) }
    ];

    for (const body of invalidBodies) {
        const response = await request(app)
            .post('/api/messages')
            .set('Authorization', 'Bearer valid-token')
            .send(body);

        assert.equal(response.status, 400, JSON.stringify(body).slice(0, 60));
    }

    assert.equal(saved.length, 0);
});

test('rejects malformed JSON with 400', async () => {
    const { app } = createTestApp();

    const response = await request(app)
        .post('/api/messages')
        .set('Authorization', 'Bearer valid-token')
        .set('Content-Type', 'application/json')
        .send('{"roomId":');

    assert.equal(response.status, 400);
});

test('returns a generic 500 when the database fails', async () => {
    const app = createApp({
        requireAuth: fakeRequireAuth,
        createMessage: async () => {
            throw new Error('connection lost: secret details');
        },
        logger: silentLogger
    });

    const response = await request(app)
        .post('/api/messages')
        .set('Authorization', 'Bearer valid-token')
        .send({ roomId: 'general', text: 'Hi' });

    assert.equal(response.status, 500);
    assert.deepEqual(response.body, { error: 'Internal server error.' });
});
