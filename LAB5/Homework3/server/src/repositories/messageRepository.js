import { Message } from '../models/Message.js';

import {
  serializeMessage,
} from '../utils/serializeMessage.js';

export const messageRepository = {
  async listByRoom(roomId, limit) {
    const documents = await Message.find({
      roomId,
    })
      .sort({
        createdAt: -1,
        _id: -1,
      })
      .limit(limit)
      .lean()
      .exec();

    return documents
      .reverse()
      .map(serializeMessage);
  },

  async createMessage({
    roomId,
    senderUid,
    senderName,
    text,
  }) {
    const message = await Message.create({
      roomId,
      senderUid,
      senderName,
      text,
    });

    return serializeMessage(message);
  },
};