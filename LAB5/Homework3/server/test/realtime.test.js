import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import { createApp } from '../src/app.js';

import {
  ROOM_IDS,
} from '../src/constants/rooms.js';

import {
  MESSAGE_EVENT,
  getRoomChannel,
} from '../src/constants/realtime.js';

import {
  buildStreamPipeline,
  buildMessageEvent,
  createMessageStream,
} from '../src/services/messageStream.js';

const TOKEN = 'header.payload.signature';

const CHANNEL = getRoomChannel(ROOM_IDS[0]);

function createChange(roomId = ROOM_IDS[0]) {
  return {
    operationType: 'insert',
    fullDocument: {
      _id: 'message-001',
      roomId,
      senderUid: 'test-user',
      senderName: 'Test User',
      text: 'Test message',
      createdAt: new Date('2026-12-10T10:00:00Z'),
      updatedAt: new Date('2026-12-10T10:00:00Z'),
    },
  };
}

function createFixture() {
  const calls = [];

  const app = createApp({
    verifyIdToken: async () => ({
      uid: 'verified-user',
      name: 'Verified User',
    }),

    authorizeChannel: (socketId, channel) => {
      calls.push({ socketId, channel });

      return {
        auth: 'mock-signature',
      };
    },
  });

  return { app, calls };
}

function authorize(req) {
  return req.set(
    'Authorization',
    `Bearer ${TOKEN}`,
  );
}

test('private channel authorization requires a token', async () => {
  const { app, calls } = createFixture();

  await request(app)
    .post('/api/pusher/auth')
    .send({
      socket_id: '123.456',
      channel_name: CHANNEL,
    })
    .expect(401);

  assert.equal(calls.length, 0);
});

test('authenticated users can authorize allowed channels', async () => {
  const { app, calls } = createFixture();

  for (const roomId of ROOM_IDS) {
    const channel = getRoomChannel(roomId);

    const response = await authorize(
      request(app).post('/api/pusher/auth'),
    )
      .type('form')
      .send({
        socket_id: '123.456',
        channel_name: channel,
      })
      .expect(200);

    assert.equal(
      response.body.auth,
      'mock-signature',
    );
  }

  assert.equal(calls.length, 2);
});

test('unknown and public channels are forbidden', async () => {
  const { app, calls } = createFixture();

  for (const channel of [
    'private-room-unknown',
    'public-room',
    'presence-room',
  ]) {
    await authorize(
      request(app).post('/api/pusher/auth'),
    )
      .send({
        socket_id: '123.456',
        channel_name: channel,
      })
      .expect(403);
  }

  assert.equal(calls.length, 0);
});

test('invalid socket IDs are rejected', async () => {
  const { app, calls } = createFixture();

  await authorize(
    request(app).post('/api/pusher/auth'),
  )
    .send({
      socket_id: 'invalid-socket',
      channel_name: CHANNEL,
    })
    .expect(400);

  assert.equal(calls.length, 0);
});

test('the stream pipeline filters allowed room inserts', () => {
  assert.deepEqual(buildStreamPipeline(), [
    {
      $match: {
        operationType: 'insert',
        'fullDocument.roomId': {
          $in: [...ROOM_IDS],
        },
      },
    },
  ]);
});

test('each message is routed to its matching private channel', () => {
  for (const roomId of ROOM_IDS) {
    const event = buildMessageEvent(
      createChange(roomId),
    );

    assert.equal(
      event.channel,
      getRoomChannel(roomId),
    );

    assert.equal(event.event, MESSAGE_EVENT);
    assert.equal(event.data._id, 'message-001');
    assert.equal(event.data.roomId, roomId);
  }
});

test('unsupported changes are ignored', () => {
  assert.equal(
    buildMessageEvent(createChange('unknown-room')),
    null,
  );

  assert.equal(
    buildMessageEvent({
      ...createChange(),
      operationType: 'update',
    }),
    null,
  );

  assert.equal(buildMessageEvent(null), null);
});

test('oversized event payloads request history recovery', () => {
  const change = createChange();

  change.fullDocument.text = '\u0000'.repeat(2000);

  const event = buildMessageEvent(change);

  assert.equal(event.data.historyRequired, true);
  assert.equal(event.data._id, 'message-001');
});

test('repeated starts do not create duplicate watchers', {
  timeout: 5000,
}, async (t) => {
  let opens = 0;
  let closes = 0;
  let resolveNext;
  let published = 0;

  let resolvePublished;

  const publishedSignal = new Promise((resolve) => {
    resolvePublished = resolve;
  });

  const watcher = createMessageStream({
    watch() {
      opens += 1;

      let first = true;

      return {
        async next() {
          if (first) {
            first = false;
            return createChange();
          }

          return new Promise((resolve) => {
            resolveNext = resolve;
          });
        },

        async close() {
          closes += 1;
          resolveNext?.(null);
        },
      };
    },

    async publish() {
      published += 1;
      resolvePublished();
    },

    getOperationTime: async () => ({}),
  });

  t.after(() => watcher.stop());

  watcher.start({});
  watcher.start({});

  await publishedSignal;
  await watcher.stop();

  assert.equal(opens, 1);
  assert.equal(closes, 1);
  assert.equal(published, 1);
});

test('stream errors close the old watcher before reconnecting', {
  timeout: 5000,
}, async (t) => {
  let opens = 0;
  let closes = 0;
  let resolveNext;
  let resolveReconnected;

  const reconnected = new Promise((resolve) => {
    resolveReconnected = resolve;
  });

  const watcher = createMessageStream({
    retryDelay: 10,

    watch() {
      opens += 1;

      const attempt = opens;

      return {
        async next() {
          if (attempt === 1) {
            throw new Error('Simulated stream error');
          }

          return new Promise((resolve) => {
            resolveNext = resolve;
            resolveReconnected();
          });
        },

        async close() {
          closes += 1;

          if (attempt === 2) {
            resolveNext?.(null);
          }
        },
      };
    },

    publish: async () => {},
    getOperationTime: async () => ({}),
  });

  t.after(() => watcher.stop());

  watcher.start({});

  await reconnected;

  assert.equal(opens, 2);
  assert.equal(closes, 1);

  await watcher.stop();

  assert.equal(closes, 2);
});