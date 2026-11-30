import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ROLE, MESSAGE_LIMITS, Message } from '../src/models/message.js';

const validMessage = {
    roomId: 'general',
    senderUid: 'firebase-uid-123',
    senderName: 'Test User',
    text: 'Hello room'
};

function validationErrors(fields) {
    return new Message(fields).validateSync()?.errors ?? {};
}

test('accepts a valid message and applies the default role', () => {
    const message = new Message(validMessage);

    assert.equal(message.validateSync(), undefined);
    assert.equal(message.role, DEFAULT_ROLE);
});

test('trims string fields', () => {
    const message = new Message({
        ...validMessage,
        roomId: '  general  ',
        senderName: '  Test User  ',
        text: '  Hello room  '
    });

    assert.equal(message.validateSync(), undefined);
    assert.equal(message.roomId, 'general');
    assert.equal(message.senderName, 'Test User');
    assert.equal(message.text, 'Hello room');
});

test('rejects empty and whitespace-only text', () => {
    assert.ok(validationErrors({ ...validMessage, text: '' }).text);
    assert.ok(validationErrors({ ...validMessage, text: '   ' }).text);
});

test('rejects text longer than the limit', () => {
    const text = 'a'.repeat(MESSAGE_LIMITS.text + 1);

    assert.ok(validationErrors({ ...validMessage, text }).text);
});

test('accepts text at the length limit', () => {
    const text = 'a'.repeat(MESSAGE_LIMITS.text);

    assert.equal(validationErrors({ ...validMessage, text }).text, undefined);
});

test('rejects invalid room IDs', () => {
    const invalidRoomIds = [
        '',
        'room 1',
        '../admin',
        'room#1',
        '-room',
        'a'.repeat(65)
    ];

    for (const roomId of invalidRoomIds) {
        assert.ok(
            validationErrors({ ...validMessage, roomId }).roomId,
            `expected roomId "${roomId}" to be rejected`
        );
    }
});

test('accepts room IDs with letters, digits, underscores and hyphens', () => {
    for (const roomId of ['general', 'room-1', 'Room_2', 'a'.repeat(64)]) {
        assert.equal(validationErrors({ ...validMessage, roomId }).roomId, undefined);
    }
});

test('rejects missing required fields', () => {
    const errors = validationErrors({});

    assert.ok(errors.roomId);
    assert.ok(errors.senderUid);
    assert.ok(errors.senderName);
    assert.ok(errors.text);
});

test('rejects an empty or overly long role', () => {
    assert.ok(validationErrors({ ...validMessage, role: '' }).role);
    assert.ok(validationErrors({ ...validMessage, role: 'r'.repeat(MESSAGE_LIMITS.role + 1) }).role);
});

test('rejects overly long sender fields', () => {
    const errors = validationErrors({
        ...validMessage,
        senderUid: 'u'.repeat(MESSAGE_LIMITS.senderUid + 1),
        senderName: 'n'.repeat(MESSAGE_LIMITS.senderName + 1)
    });

    assert.ok(errors.senderUid);
    assert.ok(errors.senderName);
});

test('enables automatic timestamps and a stable ObjectId', () => {
    const message = new Message(validMessage);

    assert.equal(Message.schema.options.timestamps, true);
    assert.ok(Message.schema.path('createdAt'));
    assert.ok(Message.schema.path('updatedAt'));
    assert.match(message._id.toString(), /^[0-9a-f]{24}$/);
});
