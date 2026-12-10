import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import { createApp } from '../src/app.js';

import {
  ROOM_IDS,
} from '../src/constants/rooms.js';

const TOKEN = 'header.payload.signature';

const ROOM_A = ROOM_IDS[0];
const ROOM_B = ROOM_IDS[1];

function createFixture() {
  const messages = [];
  const calls = {
    reads: [],
    writes: [],
  };

  const repository = {
    async listByRoom(roomId, limit) {
      calls.reads.push({
        roomId,
        limit,
      });

      return messages
        .filter(
          (message) => message.roomId === roomId,
        )
        .slice(-limit);
    },

    async createMessage(input) {
      calls.writes.push(input);

      const message = {
        _id: String(messages.length + 1),
        ...input,
        createdAt: '2026-12-10T10:00:00.000Z',
        updatedAt: '2026-12-10T10:00:00.000Z',
      };

      messages.push(message);

      return message;
    },
  };

  const app = createApp({
    verifyIdToken: async () => ({
      uid: 'verified-user-001',
      name: 'Verified User',
    }),

    messageRepository: repository,
  });

  return {
    app,
    calls,
    messages,
  };
}

function authorize(req) {
  return req.set(
    'Authorization',
    `Bearer ${TOKEN}`,
  );
}

function roomPath(roomId = ROOM_A) {
  return `/api/rooms/${roomId}/messages`;
}

test('unauthenticated requests cannot read room history', async () => {
  const { app, calls } = createFixture();

  const response = await request(app)
    .get(roomPath());

  assert.equal(response.status, 401);
  assert.equal(calls.reads.length, 0);
});

test('unauthenticated requests cannot create messages', async () => {
  const { app, calls } = createFixture();

  const response = await request(app)
    .post(roomPath())
    .send({
      text: 'Unauthorized message',
    });

  assert.equal(response.status, 401);
  assert.equal(calls.writes.length, 0);
});

test('invalid tokens cannot create messages', async () => {
  let writes = 0;

  const app = createApp({
    verifyIdToken: async () => {
      throw Object.assign(
        new Error('Invalid token'),
        {
          code: 'auth/invalid-id-token',
        },
      );
    },

    messageRepository: {
      async createMessage() {
        writes += 1;
      },
    },
  });

  const response = await authorize(
    request(app).post(roomPath()),
  ).send({
    text: 'Invalid token message',
  });

  assert.equal(response.status, 401);
  assert.equal(writes, 0);
});

test('authenticated users receive both allowed rooms', async () => {
  const { app } = createFixture();

  const response = await authorize(
    request(app).get('/api/rooms'),
  );

  assert.equal(response.status, 200);

  assert.deepEqual(
    response.body.rooms.map(
      (room) => room.id,
    ),
    ROOM_IDS,
  );

  assert.equal(
    response.headers['cache-control'],
    'no-store',
  );
});

test('unknown rooms are rejected before repository access', async () => {
  const { app, calls } = createFixture();

  const readResponse = await authorize(
    request(app).get(roomPath('unknown-room')),
  );

  const writeResponse = await authorize(
    request(app).post(roomPath('unknown-room')),
  ).send({
    text: 'Unknown room',
  });

  assert.equal(readResponse.status, 404);
  assert.equal(writeResponse.status, 404);
  assert.equal(calls.reads.length, 0);
  assert.equal(calls.writes.length, 0);
});

test('room history uses a default limit of 50', async () => {
  const { app, calls } = createFixture();

  const response = await authorize(
    request(app).get(roomPath()),
  );

  assert.equal(response.status, 200);

  assert.deepEqual(calls.reads, [
    {
      roomId: ROOM_A,
      limit: 50,
    },
  ]);
});

test('room history accepts valid custom limits', async () => {
  const { app, calls } = createFixture();

  const response = await authorize(
    request(app).get(roomPath()),
  ).query({
    limit: 10,
  });

  assert.equal(response.status, 200);
  assert.equal(calls.reads[0].limit, 10);
});

test('invalid history limits are rejected', async () => {
  const { app, calls } = createFixture();

  for (const limit of [
    '0',
    '-1',
    '101',
    '1.5',
    'abc',
    '',
  ]) {
    const response = await authorize(
      request(app).get(roomPath()),
    ).query({
      limit,
    });

    assert.equal(response.status, 400);

    assert.equal(
      response.body.error,
      'INVALID_HISTORY_LIMIT',
    );
  }

  assert.equal(calls.reads.length, 0);
});

test('empty rooms return an empty message array', async () => {
  const { app } = createFixture();

  const response = await authorize(
    request(app).get(roomPath()),
  );

  assert.equal(response.status, 200);

  assert.deepEqual(response.body, {
    roomId: ROOM_A,
    messages: [],
  });
});

test('valid messages use verified sender identity', async () => {
  const { app, calls } = createFixture();

  const response = await authorize(
    request(app).post(roomPath()),
  ).send({
    text: '  Hello everyone!  ',
  });

  assert.equal(response.status, 201);

  assert.deepEqual(calls.writes, [
    {
      roomId: ROOM_A,
      senderUid: 'verified-user-001',
      senderName: 'Verified User',
      text: 'Hello everyone!',
    },
  ]);

  assert.ok(response.body.message._id);

  assert.equal(
    response.body.message.senderUid,
    'verified-user-001',
  );
});

test('invalid message bodies cannot cause database writes', async () => {
  const { app, calls } = createFixture();

  const invalidBodies = [
    {},
    { text: '' },
    { text: '   ' },
    { text: null },
    { text: 123 },
    { text: true },
    { text: ['hello'] },
    { text: { value: 'hello' } },
    { text: 'a'.repeat(2001) },
    ['hello'],
  ];

  for (const body of invalidBodies) {
    const response = await authorize(
      request(app).post(roomPath()),
    ).send(body);

    assert.equal(response.status, 400);
  }

  assert.equal(calls.writes.length, 0);
});

test('messages at the maximum length are accepted', async () => {
  const { app, calls } = createFixture();

  const response = await authorize(
    request(app).post(roomPath()),
  ).send({
    text: 'a'.repeat(2000),
  });

  assert.equal(response.status, 201);
  assert.equal(calls.writes.length, 1);
});

test('client-supplied identity and roles are rejected', async () => {
  const { app, calls } = createFixture();

  for (const extraFields of [
    { senderUid: 'spoofed-user' },
    { senderName: 'Fake User' },
    { role: 'admin' },
    { roomId: ROOM_B },
    { _id: 'fake-message-id' },
  ]) {
    const response = await authorize(
      request(app).post(roomPath()),
    ).send({
      text: 'Spoofing attempt',
      ...extraFields,
    });

    assert.equal(response.status, 400);
  }

  assert.equal(calls.writes.length, 0);
});

test('messages remain isolated between the two rooms', async () => {
  const { app } = createFixture();

  await authorize(
    request(app).post(roomPath(ROOM_A)),
  )
    .send({ text: 'Room A message' })
    .expect(201);

  await authorize(
    request(app).post(roomPath(ROOM_B)),
  )
    .send({ text: 'Room B message' })
    .expect(201);

  const firstRoom = await authorize(
    request(app).get(roomPath(ROOM_A)),
  );

  const secondRoom = await authorize(
    request(app).get(roomPath(ROOM_B)),
  );

  assert.equal(firstRoom.status, 200);
  assert.equal(secondRoom.status, 200);

  assert.equal(
    firstRoom.body.messages.length,
    1,
  );

  assert.equal(
    secondRoom.body.messages.length,
    1,
  );

  assert.equal(
    firstRoom.body.messages[0].text,
    'Room A message',
  );

  assert.equal(
    secondRoom.body.messages[0].text,
    'Room B message',
  );
});

test('repository failures return a safe server error', async () => {
  const app = createApp({
    verifyIdToken: async () => ({
      uid: 'verified-user',
      name: 'Verified User',
    }),

    messageRepository: {
      async listByRoom() {
        throw new Error('Private database details');
      },
    },
  });

  const response = await authorize(
    request(app).get(roomPath()),
  );

  assert.equal(response.status, 500);

  assert.equal(
    response.body.error,
    'INTERNAL_SERVER_ERROR',
  );

  assert.ok(
    !JSON.stringify(response.body).includes(
      'Private database details',
    ),
  );
});