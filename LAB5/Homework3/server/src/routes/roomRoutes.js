import { Router } from 'express';

import {
  ROOMS,
  isValidRoomId,
} from '../constants/rooms.js';

import {
  MAX_MESSAGE_LENGTH,
} from '../models/Message.js';

const DEFAULT_HISTORY_LIMIT = 50;
const MAX_HISTORY_LIMIT = 100;

function validateRoom(req, res, next) {
  if (!isValidRoomId(req.params.roomId)) {
    return res.status(404).json({
      error: 'ROOM_NOT_FOUND',
      message: 'The requested room does not exist.',
    });
  }

  return next();
}

function parseHistoryLimit(value) {
  if (value === undefined) {
    return DEFAULT_HISTORY_LIMIT;
  }

  if (
    typeof value !== 'string' ||
    !/^\d+$/.test(value)
  ) {
    return null;
  }

  const limit = Number(value);

  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > MAX_HISTORY_LIMIT
  ) {
    return null;
  }

  return limit;
}

function parseMessageBody(body) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
    return null;
  }

  const keys = Object.keys(body);

  if (
    keys.length !== 1 ||
    !Object.hasOwn(body, 'text') ||
    typeof body.text !== 'string'
  ) {
    return null;
  }

  const text = body.text.trim();

  if (
    text.length === 0 ||
    text.length > MAX_MESSAGE_LENGTH
  ) {
    return null;
  }

  return text;
}

export function createRoomRouter({
  requireAuth,
  messageRepository,
}) {
  const router = Router();

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.use(requireAuth);

  router.get('/', (req, res) => {
    res.status(200).json({
      rooms: ROOMS,
    });
  });

  router.get(
    '/:roomId/messages',
    validateRoom,
    async (req, res) => {
      const limit = parseHistoryLimit(
        req.query.limit,
      );

      if (limit === null) {
        return res.status(400).json({
          error: 'INVALID_HISTORY_LIMIT',
          message: 'History limit must be between 1 and 100.',
        });
      }

      const messages =
        await messageRepository.listByRoom(
          req.params.roomId,
          limit,
        );

      return res.status(200).json({
        roomId: req.params.roomId,
        messages,
      });
    },
  );

  router.post(
    '/:roomId/messages',
    validateRoom,
    async (req, res) => {
      const text = parseMessageBody(req.body);

      if (text === null) {
        return res.status(400).json({
          error: 'INVALID_MESSAGE',
          message:
            'Provide only a text field containing 1 to 2000 characters.',
        });
      }

      const message =
        await messageRepository.createMessage({
          roomId: req.params.roomId,
          senderUid: req.user.uid,
          senderName: req.user.name,
          text,
        });

      return res.status(201).json({
        message,
      });
    },
  );

  return router;
}