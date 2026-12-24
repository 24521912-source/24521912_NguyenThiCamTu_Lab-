import { Router } from 'express';
import { z } from 'zod';

import { authorize } from '../auth/authorize.ts';
import { HttpError, parseInput } from '../http/errors.ts';
import { FEED_CHANNEL } from '../realtime/eventSchema.ts';
import type { FeedPublisher } from '../realtime/publisher.ts';

/** The field names belong to the Pusher protocol. */
const ChannelAuthSchema = z.strictObject({
  socket_id: z.string().regex(/^\d+\.\d+$/),
  channel_name: z.string().max(200),
});

export function createRealtimeRouter(publisher: FeedPublisher | null): Router {
  const router = Router();

  router.post('/auth', authorize('feed:read'), (req, res) => {
    const { socket_id, channel_name } = parseInput(ChannelAuthSchema, req.body);
    if (channel_name !== FEED_CHANNEL) {
      throw new HttpError(403, 'forbidden_channel', 'You cannot subscribe to this channel.');
    }
    if (!publisher) throw new HttpError(503, 'realtime_unavailable', 'Live updates are not configured.');
    res.json(publisher.authorize(socket_id));
  });

  return router;
}
