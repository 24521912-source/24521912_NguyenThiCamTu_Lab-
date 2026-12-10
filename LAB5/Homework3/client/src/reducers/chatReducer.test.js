import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  CHAT_ACTIONS as A,
  chatReducer,
  createInitialChatState,
} from './chatReducer.js';

import {
  ROOM_IDS,
} from '../constants/rooms.js';

const [ROOM_A, ROOM_B] = ROOM_IDS;

function message(id, overrides = {}) {
  return {
    _id: id,
    roomId: ROOM_A,
    senderUid: 'user-001',
    senderName: 'Test User',
    text: 'Test message',
    createdAt: '2026-12-10T10:00:00Z',
    updatedAt: '2026-12-10T10:00:00Z',
    ...overrides,
  };
}

function receive(state, value) {
  return chatReducer(state, {
    type: A.MESSAGE_RECEIVED,
    message: value,
  });
}

function startHistory(state, requestId) {
  return chatReducer(state, {
    type: A.HISTORY_STARTED,
    roomId: ROOM_A,
    requestId,
  });
}

describe('chatReducer', () => {
  it('initializes two empty rooms', () => {
    const state = createInitialChatState();

    expect(state.activeRoomId).toBe(ROOM_A);
    expect(Object.keys(state.rooms)).toEqual(ROOM_IDS);
    expect(state.rooms[ROOM_A].messages).toEqual([]);
    expect(state.rooms[ROOM_B].messages).toEqual([]);
  });

  it('switches the active room without mutating state', () => {
    const initial = createInitialChatState();

    const next = chatReducer(initial, {
      type: A.SELECT_ROOM,
      roomId: ROOM_B,
    });

    expect(next.activeRoomId).toBe(ROOM_B);
    expect(initial.activeRoomId).toBe(ROOM_A);
  });

  it('rejects unknown rooms', () => {
    const state = createInitialChatState();

    expect(
      chatReducer(state, {
        type: A.SELECT_ROOM,
        roomId: 'unknown',
      }),
    ).toBe(state);
  });

  it('keeps room messages isolated', () => {
    let state = createInitialChatState();

    state = receive(state, message('1'));

    state = receive(
      state,
      message('2', { roomId: ROOM_B }),
    );

    expect(state.rooms[ROOM_A].messages[0]._id)
      .toBe('1');

    expect(state.rooms[ROOM_B].messages[0]._id)
      .toBe('2');
  });

  it('ignores duplicate message identifiers', () => {
    let state = createInitialChatState();

    state = receive(state, message('1'));

    const next = receive(state, message('1'));

    expect(next).toBe(state);

    expect(next.rooms[ROOM_A].messages)
      .toHaveLength(1);
  });

  it('sorts out-of-order messages and timestamp ties', () => {
    let state = createInitialChatState();

    state = receive(state, message('3'));
    state = receive(state, message('2'));

    state = receive(
      state,
      message('1', {
        createdAt: '2026-12-10T09:00:00Z',
      }),
    );

    expect(
      state.rooms[ROOM_A].messages.map(
        (item) => item._id,
      ),
    ).toEqual(['1', '2', '3']);
  });

  it('merges history with incoming events', () => {
    let state = createInitialChatState();

    state = startHistory(state, 'request-1');

    state = receive(state, message('2'));

    state = chatReducer(state, {
      type: A.HISTORY_SUCCEEDED,
      roomId: ROOM_A,
      requestId: 'request-1',
      messages: [
        message('1'),
        message('2'),
        message('3', { roomId: ROOM_B }),
      ],
    });

    expect(state.rooms[ROOM_A].status)
      .toBe('ready');

    expect(
      state.rooms[ROOM_A].messages.map(
        (item) => item._id,
      ),
    ).toEqual(['1', '2']);
  });

  it('ignores stale history responses', () => {
    let state = createInitialChatState();

    state = startHistory(state, 'old');
    state = startHistory(state, 'new');

    const next = chatReducer(state, {
      type: A.HISTORY_SUCCEEDED,
      roomId: ROOM_A,
      requestId: 'old',
      messages: [message('1')],
    });

    expect(next).toBe(state);
  });

  it('does not change the active room when old-room history arrives', () => {
    let state = createInitialChatState();

    state = startHistory(state, 'request-1');

    state = chatReducer(state, {
      type: A.SELECT_ROOM,
      roomId: ROOM_B,
    });

    state = chatReducer(state, {
      type: A.HISTORY_SUCCEEDED,
      roomId: ROOM_A,
      requestId: 'request-1',
      messages: [message('1')],
    });

    expect(state.activeRoomId).toBe(ROOM_B);
    expect(state.rooms[ROOM_B].messages).toEqual([]);
  });

  it('preserves existing messages on history failure', () => {
    let state = createInitialChatState();

    state = receive(state, message('1'));
    state = startHistory(state, 'request-1');

    state = chatReducer(state, {
      type: A.HISTORY_FAILED,
      roomId: ROOM_A,
      requestId: 'request-1',
      error: 'Network failure',
    });

    expect(state.rooms[ROOM_A].status)
      .toBe('error');

    expect(state.rooms[ROOM_A].error)
      .toBe('Network failure');

    expect(state.rooms[ROOM_A].messages)
      .toHaveLength(1);
  });

  it('rejects malformed messages', () => {
    const state = createInitialChatState();

    for (const value of [
      null,
      {},
      message('1', { text: 123 }),
      message('2', { roomId: 'unknown' }),
      message('3', { createdAt: 'invalid' }),
    ]) {
      expect(receive(state, value)).toBe(state);
    }
  });

  it('resets all chat data', () => {
    const state = receive(
      createInitialChatState(),
      message('1'),
    );

    expect(
      chatReducer(state, {
        type: A.RESET,
      }),
    ).toEqual(createInitialChatState());
  });
});