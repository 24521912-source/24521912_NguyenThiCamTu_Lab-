import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createMessageWatcher } from '../../src/changeStream.js';
import { connectDatabase, disconnectDatabase } from '../../src/config/database.js';
import { Message } from '../../src/models/message.js';
import { broadcastMessage } from '../../src/services/broadcast.js';

// Real MongoDB replica set + real Change Stream; Pusher is replaced by a
// recording client so this test never contacts external services.
const testUri = process.env.MONGODB_TEST_URI;
const skip = !testUri && 'MONGODB_TEST_URI is not set';

const triggers = [];
const recordingPusher = {
    trigger: async (channel, event, payload) => {
        triggers.push({ channel, event, payload });
    }
};

let watcher;
let app;

function fakeRequireAuth(req, res, next) {
    if (req.get('authorization') !== 'Bearer demo-token') {
        return res.status(401).json({ error: 'Invalid or expired ID token.' });
    }

    req.user = { uid: 'demo-uid', name: 'Demo User' };
    return next();
}

async function waitFor(predicate, timeoutMs = 5000) {
    const started = Date.now();

    while (!predicate()) {
        if (Date.now() - started > timeoutMs) {
            throw new Error('Timed out waiting for change stream event.');
        }

        await new Promise((resolve) => setTimeout(resolve, 50));
    }
}

before(async () => {
    if (skip) {
        return;
    }

    if (!/_test(\?|$)/.test(new URL(testUri).pathname + '?')) {
        throw new Error('MONGODB_TEST_URI must point to a database whose name ends with _test.');
    }

    await connectDatabase(testUri);
    await Message.deleteMany({});

    watcher = createMessageWatcher({
        broadcast: (doc) => broadcastMessage(recordingPusher, doc),
        logger: { warn: () => {}, error: () => {} }
    });
    await watcher.start();

    app = createApp({ requireAuth: fakeRequireAuth, logger: { error: () => {} } });
});

after(async () => {
    if (skip) {
        return;
    }

    await watcher?.close();
    await Message.deleteMany({});
    await disconnectDatabase();
});

test('one HTTP insert produces exactly one room-scoped event', { skip }, async () => {
    triggers.length = 0;

    const response = await request(app)
        .post('/api/messages')
        .set('Authorization', 'Bearer demo-token')
        .send({ roomId: 'demo-a', text: 'Fictional hello A' });

    assert.equal(response.status, 201);
    await waitFor(() => triggers.length >= 1);
    await new Promise((resolve) => setTimeout(resolve, 300));

    assert.equal(triggers.length, 1);
    assert.equal(triggers[0].channel, 'room-demo-a');
    assert.equal(triggers[0].event, 'chat-message');
    assert.equal(triggers[0].payload._id, response.body._id);
    assert.equal(typeof triggers[0].payload._id, 'string');
});

test('two rooms receive events only on their own channels', { skip }, async () => {
    triggers.length = 0;

    for (const roomId of ['demo-a', 'demo-b']) {
        await request(app)
            .post('/api/messages')
            .set('Authorization', 'Bearer demo-token')
            .send({ roomId, text: `Fictional message for ${roomId}` })
            .expect(201);
    }

    await waitFor(() => triggers.length >= 2);

    const byChannel = Object.fromEntries(triggers.map((t) => [t.channel, t.payload.text]));
    assert.deepEqual(byChannel, {
        'room-demo-a': 'Fictional message for demo-a',
        'room-demo-b': 'Fictional message for demo-b'
    });
});

test('rejected requests insert nothing and broadcast nothing', { skip }, async () => {
    triggers.length = 0;
    const before = await Message.countDocuments();

    await request(app).post('/api/messages').send({ roomId: 'demo-a', text: 'No token' }).expect(401);
    await request(app)
        .post('/api/messages')
        .set('Authorization', 'Bearer demo-token')
        .send({ roomId: 'demo-a', text: '   ' })
        .expect(400);

    await new Promise((resolve) => setTimeout(resolve, 500));

    assert.equal(await Message.countDocuments(), before);
    assert.equal(triggers.length, 0);
});

test('updates do not trigger broadcasts', { skip }, async () => {
    const doc = await Message.create({
        roomId: 'demo-a',
        senderUid: 'demo-uid',
        senderName: 'Demo User',
        text: 'Fictional original'
    });
    await waitFor(() => triggers.some((t) => t.payload._id === doc._id.toString()));
    triggers.length = 0;

    await Message.updateOne({ _id: doc._id }, { text: 'Fictional edited' });
    await new Promise((resolve) => setTimeout(resolve, 500));

    assert.equal(triggers.length, 0);
});
