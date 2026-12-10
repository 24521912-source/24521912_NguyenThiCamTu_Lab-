import {
  ROOM_IDS,
  isValidRoomId,
} from '../constants/rooms.js';

import {
  mergeMessages,
  normalizeMessage,
} from '../utils/messages.js';

export const CHAT_ACTIONS = Object.freeze({
  SELECT_ROOM: 'chat/selectRoom',
  HISTORY_STARTED: 'chat/historyStarted',
  HISTORY_SUCCEEDED: 'chat/historySucceeded',
  HISTORY_FAILED: 'chat/historyFailed',
  MESSAGE_RECEIVED: 'chat/messageReceived',
  RESET: 'chat/reset',
});

export function createInitialChatState() {
  return {
    activeRoomId: ROOM_IDS[0],

    rooms: Object.fromEntries(
      ROOM_IDS.map((roomId) => [
        roomId,
        {
          messages: [],
          status: 'idle',
          error: '',
          requestId: null,
        },
      ]),
    ),
  };
}

function updateRoom(state, roomId, patch) {
  return {
    ...state,
    rooms: {
      ...state.rooms,
      [roomId]: {
        ...state.rooms[roomId],
        ...patch,
      },
    },
  };
}

export function chatReducer(state, action) {
  switch (action.type) {
    case CHAT_ACTIONS.SELECT_ROOM: {
      if (
        !isValidRoomId(action.roomId) ||
        state.activeRoomId === action.roomId
      ) {
        return state;
      }

      return {
        ...state,
        activeRoomId: action.roomId,
      };
    }

    case CHAT_ACTIONS.HISTORY_STARTED: {
      const { roomId, requestId } = action;

      if (
        !isValidRoomId(roomId) ||
        typeof requestId !== 'string' ||
        !requestId
      ) {
        return state;
      }

      return updateRoom(state, roomId, {
        status: 'loading',
        requestId,
        error: '',
      });
    }

    case CHAT_ACTIONS.HISTORY_SUCCEEDED: {
      const { roomId, requestId, messages } = action;

      if (
        !isValidRoomId(roomId) ||
        state.rooms[roomId].status !== 'loading' ||
        state.rooms[roomId].requestId !== requestId ||
        !Array.isArray(messages)
      ) {
        return state;
      }

      return updateRoom(state, roomId, {
        messages: mergeMessages(
          state.rooms[roomId].messages,
          messages,
          roomId,
        ),
        status: 'ready',
        requestId: null,
        error: '',
      });
    }

    case CHAT_ACTIONS.HISTORY_FAILED: {
      const { roomId, requestId, error } = action;

      if (
        !isValidRoomId(roomId) ||
        state.rooms[roomId].status !== 'loading' ||
        state.rooms[roomId].requestId !== requestId
      ) {
        return state;
      }

      return updateRoom(state, roomId, {
        status: 'error',
        requestId: null,
        error:
          typeof error === 'string' && error
            ? error
            : 'Unable to load messages.',
      });
    }

    case CHAT_ACTIONS.MESSAGE_RECEIVED: {
      const message = normalizeMessage(
        action.message,
      );

      if (!message) {
        return state;
      }

      const room = state.rooms[message.roomId];

      if (
        room.messages.some(
          (item) => item._id === message._id,
        )
      ) {
        return state;
      }

      return updateRoom(state, message.roomId, {
        messages: mergeMessages(
          room.messages,
          [message],
          message.roomId,
        ),
      });
    }

    case CHAT_ACTIONS.RESET:
      return createInitialChatState();

    default:
      return state;
  }
}