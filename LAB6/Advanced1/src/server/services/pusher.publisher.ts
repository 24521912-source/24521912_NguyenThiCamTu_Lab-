import Pusher from 'pusher';

import { POST_INSERTED_EVENT, userChannel } from '../../shared/realtime.schema.ts';
import type { RealtimeGateway } from './realtime.publisher.ts';

export interface PusherCredentials {
  appId: string;
  key: string;
  secret: string;
  cluster: string;
}

export function createPusherGateway(credentials: PusherCredentials): RealtimeGateway {
  const pusher = new Pusher({ ...credentials, useTLS: true, timeout: 5_000 });

  return {
    async publishInserted(post) {
      await pusher.trigger(userChannel(post.ownerUid), POST_INSERTED_EVENT, post);
    },
    authorizeChannel: (socketId, channel) => pusher.authorizeChannel(socketId, channel),
  };
}
