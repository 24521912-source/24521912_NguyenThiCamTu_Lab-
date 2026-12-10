import {
  isValidRoomId,
} from '../constants/rooms.js';

export function normalizeMessage(message) {
  if (
    !message ||
    typeof message._id !== 'string' ||
    !message._id.trim() ||
    !isValidRoomId(message.roomId) ||
    typeof message.senderUid !== 'string' ||
    !message.senderUid.trim() ||
    typeof message.senderName !== 'string' ||
    !message.senderName.trim() ||
    typeof message.text !== 'string' ||
    !message.text.trim() ||
    message.text.length > 2000 ||
    typeof message.createdAt !== 'string' ||
    typeof message.updatedAt !== 'string'
  ) {
    return null;
  }

  const createdAt = Date.parse(message.createdAt);
  const updatedAt = Date.parse(message.updatedAt);

  if (
    !Number.isFinite(createdAt) ||
    !Number.isFinite(updatedAt)
  ) {
    return null;
  }

  return {
    _id: message._id,
    roomId: message.roomId,
    senderUid: message.senderUid,
    senderName: message.senderName,
    text: message.text,
    createdAt: new Date(createdAt).toISOString(),
    updatedAt: new Date(updatedAt).toISOString(),
  };
}

export function mergeMessages(
  existing,
  incoming,
  roomId,
) {
  const byId = new Map();

  for (const raw of [...incoming, ...existing]) {
    const message = normalizeMessage(raw);

    if (!message || message.roomId !== roomId) {
      continue;
    }

    byId.set(message._id, message);
  }

  return [...byId.values()].sort((a, b) => {
    const difference =
      Date.parse(a.createdAt) -
      Date.parse(b.createdAt);

    if (difference !== 0) {
      return difference;
    }

    if (a._id === b._id) {
      return 0;
    }

    return a._id < b._id ? -1 : 1;
  });
}