import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { broadcastMessage, CHAT_EVENT, toChatEvent } from '../src/services/broadcast.js';

const createdAt = new Date('2026-11-30T10:00:00.000Z');

function messageDoc(overrides = {}) {
    return {
        _id: new mongoose.Types.ObjectId(),
        roomId: 'general',
        senderUid: 'uid-1',
        senderName: 'Alice',
        role: 'member',
        text: 'Hello',
        createdAt,
        updatedAt: createdAt,
        ...overrides
    };
}

function fakePusher({ fail = false } = {}) {
    const calls = [];

    return {
        calls,
        trigger: async (...args) => {
            calls.push(args);

            if (fail) {
                throw new Error('Pusher unavailable');
            }
        }
    };
}

test('broadcasts the lecture payload to the room channel', async () => {
    const doc = messageDoc();
    const pusher = fakePusher();

    await broadcastMessage(pusher, doc);

    assert.deepEqual(pusher.calls, [[
        'room-general',
        'chat-message',
        {
            _id: doc._id.toString(),
            text: 'Hello',
            senderName: 'Alice',
            createdAt: '2026-11-30T10:00:00.000Z'
        }
    ]]);
});

test('serializes the message ID as a string', () => {
    const chatEvent = toChatEvent(messageDoc());

    assert.equal(typeof chatEvent.payload._id, 'string');
    assert.match(chatEvent.payload._id, /^[0-9a-f]{24}$/);
    assert.equal(chatEvent.event, CHAT_EVENT);
});

test('keeps rooms isolated by channel name', async () => {
    const pusher = fakePusher();

    await broadcastMessage(pusher, messageDoc({ roomId: 'room-a' }));
    await broadcastMessage(pusher, messageDoc({ roomId: 'room-b' }));

    assert.deepEqual(pusher.calls.map(([channel]) => channel), ['room-room-a', 'room-room-b']);
});

test('does not expose senderUid or role in the payload', () => {
    const { payload } = toChatEvent(messageDoc());

    assert.deepEqual(Object.keys(payload).sort(), ['_id', 'createdAt', 'senderName', 'text']);
});

test('rejects invalid documents without calling Pusher', async () => {
    const pusher = fakePusher();

    for (const doc of [null, messageDoc({ _id: undefined }), messageDoc({ roomId: 'bad room' }), messageDoc({ text: undefined })]) {
        await assert.rejects(broadcastMessage(pusher, doc), /invalid message document/);
    }

    assert.equal(pusher.calls.length, 0);
});

test('propagates Pusher failures to the caller', async () => {
    await assert.rejects(broadcastMessage(fakePusher({ fail: true }), messageDoc()), /Pusher unavailable/);
});
