import {
  ROOM_IDS,
  isValidRoomId,
} from './rooms.js';

export const MESSAGE_EVENT = 'message-created';

export function getRoomChannel(roomId) {
  if (!isValidRoomId(roomId)) {
    throw new Error('Invalid room ID.');
  }

  return `private-room-${roomId}`;
}

export const ROOM_CHANNELS = Object.freeze(
  ROOM_IDS.map(getRoomChannel),
);

export function isAllowedChannel(channel) {
  return ROOM_CHANNELS.includes(channel);
}