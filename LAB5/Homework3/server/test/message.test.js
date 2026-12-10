import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  ROOMS,
  ROOM_IDS,
  isValidRoomId,
} from '../src/constants/rooms.js';

import {
  Message,
  MAX_MESSAGE_LENGTH,
} from '../src/models/Message.js';

import {
  serializeMessage,
} from '../src/utils/serializeMessage.js';

function createMessage(overrides = {}) {
  return new Message({
    roomId: ROOM_IDS[0],
    senderUid: 'test-user-001',
    senderName: 'Test User',
    text: 'This is a test message.',
    ...overrides,
  });
}

test('the application defines two distinct rooms', () => {
  assert.equal(ROOMS.length, 2);
  assert.equal(new Set(ROOM_IDS).size, 2);

  for (const roomId of ROOM_IDS) {
    assert.equal(isValidRoomId(roomId), true);
  }

  assert.equal(isValidRoomId('unknown-room'), false);
  assert.equal(isValidRoomId(null), false);
});

test('a valid message passes schema validation', () => {
  const message = createMessage({
    text: '  Hello world  ',
  });

  assert.equal(
    message.validateSync(),
    undefined,
  );

  assert.equal(message.text, 'Hello world');

  assert.ok(message._id);
});

test('messages cannot belong to unknown rooms', () => {
  const message = createMessage({
    roomId: 'unknown-room',
  });

  const error = message.validateSync();

  assert.ok(error);
  assert.ok(error.errors.roomId);
});

test('blank messages are rejected', () => {
  const message = createMessage({
    text: '   ',
  });

  const error = message.validateSync();

  assert.ok(error);
  assert.ok(error.errors.text);
});

test('oversized messages are rejected', () => {
  const message = createMessage({
    text: 'a'.repeat(MAX_MESSAGE_LENGTH + 1),
  });

  const error = message.validateSync();

  assert.ok(error);
  assert.ok(error.errors.text);
});

test('non-string message content is rejected', () => {
  for (const text of [123, true, { value: 'text' }]) {
    const message = createMessage({ text });

    const error = message.validateSync();

    assert.ok(error);
    assert.ok(error.errors.text);
  }
});

test('sender identity is required', () => {
  const message = createMessage({
    senderUid: '',
    senderName: '',
  });

  const error = message.validateSync();

  assert.ok(error);
  assert.ok(error.errors.senderUid);
  assert.ok(error.errors.senderName);
});

test('serialized messages use stable string identifiers', () => {
  const date = new Date(
    '2026-12-10T10:00:00.000Z',
  );

  const message = createMessage({
    createdAt: date,
    updatedAt: date,
  });

  const result = serializeMessage(message);

  assert.equal(
    result._id,
    String(message._id),
  );

  assert.equal(
    result.roomId,
    ROOM_IDS[0],
  );

  assert.equal(
    result.createdAt,
    date.toISOString(),
  );

  assert.equal(
    result.updatedAt,
    date.toISOString(),
  );

  assert.equal(
    result.text,
    message.text,
  );

  assert.deepEqual(
    Object.keys(result).sort(),
    [
      '_id',
      'roomId',
      'senderUid',
      'senderName',
      'text',
      'createdAt',
      'updatedAt',
    ].sort(),
  );
});

test('the message schema includes a room history index', () => {
  const indexes = Message.schema.indexes();

  const historyIndex = indexes.find(
    ([fields]) =>
      fields.roomId === 1 &&
      fields.createdAt === -1 &&
      fields._id === -1,
  );

  assert.ok(historyIndex);
});