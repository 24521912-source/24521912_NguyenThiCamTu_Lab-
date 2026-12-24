import Pusher from 'pusher-js';

import { ChannelAuthResponseSchema } from '../../shared/realtime.schema.ts';
import { requestJson } from '../api/posts.ts';
import type { Session } from '../auth/AuthProvider.tsx';

/** Opens a connection whose private channels are authorized as `session`. null: not configured. */
export function connectPusher(session: Session): Pusher | null {
  // The app key and cluster are public; the secret exists only on the server.
  const key = import.meta.env.VITE_PUSHER_KEY?.trim();
  const cluster = import.meta.env.VITE_PUSHER_CLUSTER?.trim();
  if (!key || !cluster) return null;

  return new Pusher(key, {
    cluster,
    channelAuthorization: {
      // The built-in transports cannot fetch a current ID token for every request.
      customHandler: ({ socketId, channelName }, callback) => {
        requestJson(session, '/api/realtime/auth', ChannelAuthResponseSchema, {
          socket_id: socketId,
          channel_name: channelName,
        }).then(
          (data) => callback(null, data),
          (error: Error) => callback(error, null),
        );
      },
    },
  });
}
