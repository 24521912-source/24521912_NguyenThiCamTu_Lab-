import { Router, urlencoded } from 'express';

import {
  isAllowedChannel,
} from '../constants/realtime.js';

export function createPusherRouter({
  requireAuth,
  authorizeChannel,
}) {
  const router = Router();

  router.post(
    '/auth',
    (req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    },
    requireAuth,
    urlencoded({
      extended: false,
      limit: '4kb',
    }),
    async (req, res) => {
      const {
        socket_id: socketId,
        channel_name: channel,
      } = req.body || {};

      if (
        typeof socketId !== 'string' ||
        !/^\d{1,20}\.\d{1,20}$/.test(socketId) ||
        typeof channel !== 'string'
      ) {
        return res.status(400).json({
          error: 'INVALID_CHANNEL_REQUEST',
          message: 'Invalid socket or channel.',
        });
      }

      if (!isAllowedChannel(channel)) {
        return res.status(403).json({
          error: 'CHANNEL_FORBIDDEN',
          message: 'Access to this channel is not allowed.',
        });
      }

      const result = await authorizeChannel(
        socketId,
        channel,
      );

      return res.status(200).json(result);
    },
  );

  return router;
}