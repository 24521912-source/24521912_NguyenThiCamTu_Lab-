import mongoose from 'mongoose';

import { ROOM_IDS } from '../constants/rooms.js';

export const MAX_MESSAGE_LENGTH = 2000;

function normalizeString(value) {
  if (typeof value !== 'string') {
    throw new TypeError('Expected a string value.');
  }

  return value.trim();
}

const messageSchema = new mongoose.Schema(
  {
    roomId: {
      type: String,
      required: true,
      enum: [...ROOM_IDS],
    },

    senderUid: {
      type: String,
      required: true,
      maxlength: 128,
      set: normalizeString,
    },

    senderName: {
      type: String,
      required: true,
      maxlength: 120,
      set: normalizeString,
    },

    text: {
      type: String,
      required: true,
      maxlength: MAX_MESSAGE_LENGTH,
      set: normalizeString,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    collection: 'messages',
    strict: 'throw',
  },
);

messageSchema.index({
  roomId: 1,
  createdAt: -1,
  _id: -1,
});

export const Message =
  mongoose.models.Message ||
  mongoose.model('Message', messageSchema);