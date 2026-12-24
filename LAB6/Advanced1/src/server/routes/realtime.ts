import { Router } from 'express';

import { ChannelAuthRequestSchema, userChannel } from '../../shared/realtime.schema.ts';
import { getUser } from '../auth/requireAuth.ts';
import { HttpError, parseInput } from '../errors.ts';
import type { RealtimeGateway } from '../services/realtime.publisher.ts';

/** Mount behind requireAuth. */
export function createRealtimeRouter(realtime: RealtimeGateway | null): Router {
  const router = Router();

  router.post('/auth', (req, res) => {
    const { socket_id, channel_name } = parseInput(ChannelAuthRequestSchema, req.body);

    if (channel_name !== userChannel(getUser(res).uid)) {
      throw new HttpError(403, 'forbidden_channel', 'You cannot subscribe to this channel.');
    }
    if (!realtime) throw new HttpError(503, 'realtime_unavailable', 'Live updates are not configured.');
    res.json(realtime.authorizeChannel(socket_id, channel_name));
  });

  return router;
}
